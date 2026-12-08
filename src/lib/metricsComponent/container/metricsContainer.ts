import {
    ComponentContainer,
    type CanvasTouchAction,
    type ContainerConfiguration,
    type ContainerContext,
} from '@/core/componentContainer'
import { AUTO_CANVAS_TOUCH_ACTION } from '@/core/types/canvasTouchAction'
import {
    AddPerformanceMetricsCommandEventLabel,
    type AddPerformanceMetricsCommand,
} from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import { MetricsState } from '@/metricsComponent/domain/metricsState'

const WINDOW_MS = 1000 * 60

export class MetricsContainer extends ComponentContainer<MetricsComponentApi> {
    protected get canvasTouchAction(): CanvasTouchAction {
        return AUTO_CANVAS_TOUCH_ACTION
    }

    protected createComponentApi(): MetricsComponentApi {
        return new MetricsComponentApi(this.eventMediator, WINDOW_MS)
    }

    protected configure({
        componentApi,
    }: ContainerContext<MetricsComponentApi>): ContainerConfiguration {
        const state = new MetricsState(WINDOW_MS)

        this.eventMediator.addHandler<AddPerformanceMetricsCommand>(
            AddPerformanceMetricsCommandEventLabel,
            async (command) => {
                state.pushSample({
                    timestampMs: command.performanceMetrics.observedAt.getTime(),
                    renderTimeMs: command.performanceMetrics.renderTimeMs,
                    refreshRateFps: command.performanceMetrics.refreshRateFps,
                })
            },
        )

        return { observers: [new MetricsObserver(state, componentApi)] }
    }
}
