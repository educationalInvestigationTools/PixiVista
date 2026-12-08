import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'
import {
    buildMappedLineMonitorSeriesList,
    LINE_MONITOR_ENDPOINT_RADIUS,
    type MappedLineMonitorSeries,
} from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorGeometry'
import { LineMonitorLayout } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayout'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'

export class LineMonitorLayer extends RenderLayer<LineMonitorLayout> {
    private series: readonly LineMonitorSeries[] = []

    constructor() {
        super(new LineMonitorLayout())
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return []
    }

    updateSeriesData(series: readonly LineMonitorSeries[]) {
        this.series = series
        this._needsRendering = true
    }

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
    }

    protected _draw(): void {
        const mappedSeries = buildMappedLineMonitorSeriesList(
            this.series,
            this.layoutDesign.width,
            this.layoutDesign.height,
        )
        for (const series of mappedSeries) {
            this.drawSeries(series)
        }
    }

    private drawSeries(series: MappedLineMonitorSeries): void {
        for (const segment of series.segments) {
            if (segment.length < 2) {
                continue
            }
            const firstPoint = segment[0]!
            this.graphics.moveTo(firstPoint.x, firstPoint.y)
            for (let index = 1; index < segment.length; index++) {
                const point = segment[index]!
                this.graphics.lineTo(point.x, point.y)
            }
            this.graphics.stroke({
                color: series.color,
                width: series.lineWidth,
                alpha: series.lineOpacity,
                cap: 'round',
                join: 'round',
            })
        }

        if (series.endpoint !== null) {
            this.graphics
                .circle(series.endpoint.x, series.endpoint.y, LINE_MONITOR_ENDPOINT_RADIUS)
                .fill({
                    color: series.color,
                    alpha: 1,
                })
        }
    }

    protected _destroy(): void {}
}
