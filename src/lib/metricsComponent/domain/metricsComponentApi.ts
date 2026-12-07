import { RenderLayerDomainApi } from '@/core/rendering/layerApi'
import type { MetricsChartsState } from '@/metricsComponent/domain/types/metricsChartsState'
import type { MetricsPoints } from '@/metricsComponent/domain/types/metricsPoints'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'
import type { MetricsChartRenderStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartRenderStyle'
import { MetricsComponentLayer } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayer'
import type { EventMediator } from '@/utils/eventMediator'

export class MetricsComponentApi extends RenderLayerDomainApi<MetricsComponentLayer> {
    constructor(eventMediator: EventMediator, windowMs: number) {
        const refreshRateStyle: MetricsChartRenderStyle = {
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

        const renderTimeStyle: MetricsChartRenderStyle = {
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

        const component = new MetricsComponentLayer(refreshRateStyle, renderTimeStyle)
        super(component, eventMediator)
    }

    updateCharts(state: MetricsChartsState): void
    /**
     * TEMPORARY compatibility path for the single-series metrics state. The
     * integration agent removes this overload once `MetricsObserver` publishes
     * `MetricsChartsState`.
     */
    updateCharts(metricsPointsData: MetricsPoints): void
    updateCharts(input: MetricsChartsState | MetricsPoints): void {
        if ('fps' in input) {
            this.component.updateCharts(input)
            return
        }
        this.component.updateCharts(input)
    }

    registerEvents(): void {}
}
