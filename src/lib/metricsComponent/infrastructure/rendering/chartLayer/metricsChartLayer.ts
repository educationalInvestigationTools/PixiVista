import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'
import { GridLayer } from '@/infrastructure/rendering/gridLayer/gridLayer'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { sharedTextMeasurement } from '@/infrastructure/rendering/labelLayer/utils/textMeasurement'
import type {
    MetricsChartPoints,
    MetricsSeriesPoints,
} from '@/metricsComponent/domain/types/metricsSeries'
import type { PointsData } from '@/metricsComponent/domain/types/pointsData'
import { LegendLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayer'
import type { LegendItem } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/types/legendItem'
import { MetricsChartLayout } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayout'
import { formatSeriesValue } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartValues'
import type { MetricsSeriesStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartStyle'
import type { MetricsChartRenderStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartRenderStyle'
import { LineMonitorLayer } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayer'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'
import { formatSecondsAsMinuteSeconds } from '@/utils/timeFormatters'

// A constant series has no range to normalize against. Drawing it in the
// middle of the plot keeps it visible without producing NaN coordinates.
const FLAT_RANGE_NORMALIZED_Y = 0.5

export class MetricsChartLayer extends RenderLayer<MetricsChartLayout> {
    private readonly style: MetricsChartRenderStyle
    private chartPoints: MetricsChartPoints = {
        series: [],
        minValue: 0,
        maxValue: 0,
    }
    private readonly gridLayer: GridLayer
    private readonly lineMonitorLayer: LineMonitorLayer
    private readonly legendLayer: LegendLayer

    constructor(
        style: MetricsChartRenderStyle,
        measurementPort: FontSizeMeasurementPort = sharedTextMeasurement,
    ) {
        super(new MetricsChartLayout())
        this.style = style

        this.gridLayer = new GridLayer()
        this.gridLayer.addLabelSide('left', (arg0: number) => this.verticalLabelTextAt(arg0))
        this.gridLayer.addLabelSide('down', (arg0: number) => this.horizontalLabelTextAt(arg0))

        this.lineMonitorLayer = new LineMonitorLayer()
        this.legendLayer = new LegendLayer(style.title, measurementPort)
        this.legendLayer.updateItems(this.buildLegendItems())

        this.container.addChild(this.gridLayer.container)
        this.container.addChild(this.lineMonitorLayer.container)
        this.container.addChild(this.legendLayer.container)
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return [this.gridLayer, this.lineMonitorLayer, this.legendLayer]
    }

    updateChartSeries(points: MetricsChartPoints) {
        this.chartPoints = points
        this.updateLegendValues()
        this.updateLineMonitorSeries()
        this.updateGridLabels()
        this._needsRendering = true
    }

    /**
     * TEMPORARY compatibility adapter for the single-series metrics path.
     *
     * The old `MetricsPoints` view only carries the raw FPS and the CPU render
     * time points. They are mapped to the first style series of each chart
     * (`Raw` for FPS, `Frame` for time); the remaining legend entries stay
     * empty and show an em dash. The integration agent removes this method
     * once `MetricsComponentLayer` is switched to `MetricsChartsState`.
     */
    updatePointsData(pointsData: PointsData) {
        const primarySeries = this.style.series[0]
        if (primarySeries === undefined) {
            return
        }
        const series: MetricsSeriesPoints[] = this.style.series.map((style, index) => ({
            id: style.id,
            points: index === 0 ? pointsData.points : [],
            currentValue: index === 0 ? pointsData.currentValue : null,
        }))
        this.updateChartSeries({
            series,
            minValue: pointsData.minValue,
            maxValue: pointsData.maxValue,
        })
    }

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this.gridLayer.updatePosition(this.layoutDesign.buildPlotPoint2D())
        this.relayoutLineMonitor()
        this.legendLayer.updatePosition(this.layoutDesign.buildLegendPoint2D())
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.applyLegendLayout()

        this.gridLayer.updateSize(this.layoutDesign.buildPlotSizeData())
        this.gridLayer.updatePosition(this.layoutDesign.buildPlotPoint2D())

        this.updateGridLabels()
        this.relayoutLineMonitor()
        this.relayoutLegend()
    }

    protected _draw(): void {
        const theme = themeManager.colors
        this.graphics
            .rect(0, 0, this.layoutDesign.width, this.layoutDesign.height)
            .fill({ color: theme.panelBg, alpha: 1 })
            .stroke({ color: theme.textMuted, width: 1, alpha: 0.8 })

        const plotX = this.layoutDesign.plotX
        const plotY = this.layoutDesign.plotY
        const plotWidth = this.layoutDesign.plotWidth
        const plotHeight = this.layoutDesign.plotHeight

        this.graphics
            .rect(plotX, plotY, plotWidth, plotHeight)
            .fill({ color: theme.panelBg, alpha: 1 })
            .stroke({ color: theme.textMuted, width: 1, alpha: 1 })
    }

    /**
     * Measures the legend with the current size and feeds the exact extra
     * height back into the chart layout. The plot starts after the legend, so
     * a stacked legend reduces the plot height by exactly that measured
     * height; an inline legend adds no height at all.
     */
    private applyLegendLayout() {
        const result = this.legendLayer.measure({
            availableWidth: this.layoutDesign.plotWidth,
            titleRowHeight: this.layoutDesign.titleHeight,
            maxExtraHeight: this.layoutDesign.maxLegendExtraHeight,
        })
        this.layoutDesign.setLegendExtraHeight(result.mode === 'stacked' ? result.extraHeight : 0)
    }

    private buildGridPlotMetrics(): { size: SizeData; position: Point2D } {
        const plotPosition = this.layoutDesign.buildPlotPoint2D()
        const gridPosition = this.gridLayer.GridPosData
        const gridSize = this.gridLayer.GridSizeData
        return {
            size: gridSize,
            position: {
                x: plotPosition.x + gridPosition.x,
                y: plotPosition.y + gridPosition.y,
            },
        }
    }

    private relayoutLineMonitor() {
        const gridMetrics = this.buildGridPlotMetrics()
        this.lineMonitorLayer.updateSize(gridMetrics.size)
        this.lineMonitorLayer.updatePosition(gridMetrics.position)
    }

    private relayoutLegend() {
        this.legendLayer.updateSize(this.layoutDesign.buildLegendSizeData())
        this.legendLayer.updatePosition(this.layoutDesign.buildLegendPoint2D())
    }

    private updateGridLabels() {
        this.gridLayer.updateLabels('left')
        this.gridLayer.updateLabels('down')
    }

    private buildLegendItems(): LegendItem[] {
        return this.style.series.map((style) => ({
            id: style.id,
            label: style.label,
            color: style.color,
            valueText: this.seriesValueText(style),
        }))
    }

    private updateLegendValues() {
        this.legendLayer.updateValues(this.style.series.map((style) => this.seriesValueText(style)))
    }

    private seriesValueText(style: MetricsSeriesStyle): string {
        const series = this.findSeriesPoints(style.id)
        return formatSeriesValue(series?.currentValue ?? null, style.precision)
    }

    private updateLineMonitorSeries() {
        const minValue = this.chartPoints.minValue
        const maxValue = this.chartPoints.maxValue
        const range = maxValue - minValue
        const hasFlatRange = !Number.isFinite(range) || range <= 0

        const series: LineMonitorSeries[] = []
        for (const style of this.style.series) {
            const chartSeries = this.findSeriesPoints(style.id)
            if (chartSeries === undefined) {
                continue
            }
            series.push({
                id: style.id,
                color: style.color,
                lineWidth: style.lineWidth,
                lineOpacity: style.lineOpacity,
                points: this.normalizePoints(chartSeries.points, minValue, maxValue, hasFlatRange),
            })
        }
        this.lineMonitorLayer.updateSeriesData(series)
    }

    private normalizePoints(
        points: MetricsSeriesPoints['points'],
        minValue: number,
        maxValue: number,
        hasFlatRange: boolean,
    ): readonly (Point2D | null)[] {
        const range = maxValue - minValue
        return points.map((point) => {
            if (point === null) {
                return null
            }
            if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
                return null
            }
            const y = hasFlatRange ? FLAT_RANGE_NORMALIZED_Y : (point.y - minValue) / range
            if (!Number.isFinite(y)) {
                return null
            }
            return { x: point.x, y }
        })
    }

    private findSeriesPoints(id: string): MetricsSeriesPoints | undefined {
        return this.chartPoints.series.find((series) => series.id === id)
    }

    private verticalLabelTextAt(normalized: number): string {
        const min = Number.isFinite(this.chartPoints.minValue) ? this.chartPoints.minValue : 0
        const max = Number.isFinite(this.chartPoints.maxValue) ? this.chartPoints.maxValue : 0
        const value = max - normalized * (max - min)
        return Number.isFinite(value) ? value.toFixed(2) : '0.00'
    }

    private horizontalLabelTextAt(normalized: number): string {
        const seconds = (this.style.windowMs / 1000) * (1 - normalized)
        return formatSecondsAsMinuteSeconds(seconds)
    }

    protected _destroy(): void {}
}
