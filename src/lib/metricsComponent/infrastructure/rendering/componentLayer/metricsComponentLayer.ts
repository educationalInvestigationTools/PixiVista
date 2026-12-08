import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'
import type { MetricsChartsState } from '@/metricsComponent/domain/types/metricsChartsState'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import type { MetricsChartStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartStyle'
import { MetricsComponentLayout } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayout'

export class MetricsComponentLayer extends RenderLayer<MetricsComponentLayout> {
    private readonly fpsChartLayer: MetricsChartLayer
    private readonly timeChartLayer: MetricsChartLayer

    constructor(fpsStyle: MetricsChartStyle, timeStyle: MetricsChartStyle) {
        super(new MetricsComponentLayout())

        this.fpsChartLayer = new MetricsChartLayer(fpsStyle)
        this.timeChartLayer = new MetricsChartLayer(timeStyle)

        this.container.addChild(this.fpsChartLayer.container)
        this.container.addChild(this.timeChartLayer.container)
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return [this.fpsChartLayer, this.timeChartLayer]
    }

    updateCharts(state: MetricsChartsState, updateReadout = true): void {
        this.fpsChartLayer.updateChartSeries(state.fps, updateReadout)
        this.timeChartLayer.updateChartSeries(state.time, updateReadout)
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
        this.fpsChartLayer.updatePosition(this.layoutDesign.buildRefreshRateChartPosition())
        this.timeChartLayer.updatePosition(this.layoutDesign.buildRenderTimeChartPosition())
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)

        this.fpsChartLayer.updateSize(this.layoutDesign.buildRefreshRateChartSize())
        this.fpsChartLayer.updatePosition(this.layoutDesign.buildRefreshRateChartPosition())

        this.timeChartLayer.updateSize(this.layoutDesign.buildRenderTimeChartSize())
        this.timeChartLayer.updatePosition(this.layoutDesign.buildRenderTimeChartPosition())
    }

    protected _destroy(): void {}
}
