import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'
import type { MetricsChartsState } from '@/metricsComponent/domain/types/metricsChartsState'
import type { MetricsPoints } from '@/metricsComponent/domain/types/metricsPoints'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import type { MetricsChartRenderStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartRenderStyle'
import { MetricsComponentLayout } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayout'

export class MetricsComponentLayer extends RenderLayer<MetricsComponentLayout> {
    private readonly refreshRateChartLayer: MetricsChartLayer
    private readonly renderTimeChartLayer: MetricsChartLayer

    constructor(
        refreshRateStyle: MetricsChartRenderStyle,
        renderTimeStyles: MetricsChartRenderStyle,
    ) {
        super(new MetricsComponentLayout())

        this.refreshRateChartLayer = new MetricsChartLayer(refreshRateStyle)

        this.renderTimeChartLayer = new MetricsChartLayer(renderTimeStyles)

        this.container.addChild(this.refreshRateChartLayer.container)
        this.container.addChild(this.renderTimeChartLayer.container)
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return [this.refreshRateChartLayer, this.renderTimeChartLayer]
    }

    updateCharts(state: MetricsChartsState): void
    /**
     * TEMPORARY compatibility path for the single-series metrics state. The
     * integration agent removes this overload once `MetricsObserver` publishes
     * `MetricsChartsState`.
     */
    updateCharts(metricsPoints: MetricsPoints): void
    updateCharts(input: MetricsChartsState | MetricsPoints): void {
        if ('fps' in input) {
            this.refreshRateChartLayer.updateChartSeries(input.fps)
            this.renderTimeChartLayer.updateChartSeries(input.time)
            return
        }
        this.refreshRateChartLayer.updatePointsData(input.refreshRatePointsData)
        this.renderTimeChartLayer.updatePointsData(input.renderTimePointsData)
    }

    protected _draw(): void {
        const theme = themeManager.colors
        this.graphics.rect(0, 0, this.layoutDesign.width, this.layoutDesign.height).fill({
            color: theme.panelBg,
            alpha: 1,
        })
    }

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this.refreshRateChartLayer.updatePosition(this.layoutDesign.buildRefreshRateChartPosition())
        this.renderTimeChartLayer.updatePosition(this.layoutDesign.buildRenderTimeChartPosition())
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)

        this.refreshRateChartLayer.updateSize(this.layoutDesign.buildRefreshRateChartSize())
        this.refreshRateChartLayer.updatePosition(this.layoutDesign.buildRefreshRateChartPosition())

        this.renderTimeChartLayer.updateSize(this.layoutDesign.buildRenderTimeChartSize())
        this.renderTimeChartLayer.updatePosition(this.layoutDesign.buildRenderTimeChartPosition())
    }

    protected _destroy(): void {}
}
