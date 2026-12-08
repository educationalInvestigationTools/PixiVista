import { RenderLayerDomainApi } from '@/core/rendering/layerApi'
import type { MetricsChartsState } from '@/metricsComponent/domain/types/metricsChartsState'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'
import type { MetricsChartStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartStyle'
import { MetricsComponentLayer } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayer'
import type { EventMediator } from '@/utils/eventMediator'

export class MetricsComponentApi extends RenderLayerDomainApi<MetricsComponentLayer> {
    constructor(eventMediator: EventMediator, windowMs: number) {
        const fpsStyle: MetricsChartStyle = {
            title: 'FPS',
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    label: 'Raw',
                    color: '#34d399',
                    unit: 'FPS',
                    precision: 1,
                    lineWidth: 1.8,
                    lineOpacity: 0.9,
                },
                {
                    id: MetricsSeriesIds.averageRefreshRate,
                    label: 'Average',
                    color: '#38bdf8',
                    unit: 'FPS',
                    precision: 1,
                    lineWidth: 2.4,
                },
            ],
            windowMs,
        }

        const timeStyle: MetricsChartStyle = {
            title: 'Time (ms)',
            series: [
                {
                    id: MetricsSeriesIds.frameTime,
                    label: 'Frame',
                    color: '#f59e0b',
                    unit: 'ms',
                    precision: 1,
                    lineWidth: 2.4,
                },
                {
                    id: MetricsSeriesIds.cpuRenderTime,
                    label: 'CPU',
                    color: '#a78bfa',
                    unit: 'ms',
                    precision: 1,
                    lineWidth: 2,
                },
                {
                    id: MetricsSeriesIds.inputToSubmit,
                    label: 'Input',
                    color: '#f472b6',
                    unit: 'ms',
                    precision: 1,
                    lineWidth: 2,
                },
            ],
            windowMs,
        }

        const component = new MetricsComponentLayer(fpsStyle, timeStyle)
        super(component, eventMediator)
    }

    updateCharts(state: MetricsChartsState, updateReadout = true): void {
        this.component.updateCharts(state, updateReadout)
    }

    registerEvents(): void {}
}
