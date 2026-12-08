import { DestroyCommand } from '@/application/commands/destroyCommand'
import { RenderManager } from '@/core/rendering/renderManager'
import { MetricsState } from '@/metricsComponent/domain/metricsState'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import {
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'
import { AddPerformanceMetricsCommandEventLabel, type AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { EventMediator } from '@/utils/eventMediator'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'

// The metrics canvas is mostly static and its data only changes at the display
// cadence. Rendering it at the main plot's refresh rate wastes GPU time.
const METRICS_CANVAS_MAX_FPS = 2

export class MetricsContainer {
    readonly eventMediator: EventMediator = new EventMediator()
    private metricsObserver?: MetricsObserver

    async init(
        htmlElement: HTMLElement,
        displayIntervalMs: number = DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    ) {
        const normalizedDisplayIntervalMs = normalizeMetricsDisplayIntervalMs(displayIntervalMs)
        const windowMs = 1000 * 60
        const renderManager = new RenderManager(
            htmlElement,
            this.eventMediator,
            { maxFps: METRICS_CANVAS_MAX_FPS },
        )
        const componentApi = new MetricsComponentApi(this.eventMediator, windowMs)
        await renderManager.init(componentApi.Component)
        const target = htmlElement.querySelector('canvas')
        target!.style.touchAction = 'auto'

        const state = new MetricsState(windowMs)
        this.metricsObserver = new MetricsObserver(
            state,
            componentApi,
            normalizedDisplayIntervalMs,
        )

        this.eventMediator.addHandler<AddPerformanceMetricsCommand>(
            AddPerformanceMetricsCommandEventLabel,
            async (command) => {
                const performanceMetrics = command.performanceMetrics
                const sample = {
                    timestampMs: performanceMetrics.observedAt.getTime(),
                    refreshRateFps: performanceMetrics.refreshRateFps,
                    averageRefreshRateFps: performanceMetrics.averageRefreshRateFps,
                    frameTimeMs: performanceMetrics.frameTimeMs,
                    cpuRenderTimeMs: performanceMetrics.cpuRenderTimeMs,
                    inputToSubmitMs: performanceMetrics.inputToSubmitMs,
                }
                state.pushSample(sample)
            },
        )
        await this.metricsObserver.init()
    }

    async destroy() {
        await this.metricsObserver?.destroy()
        this.metricsObserver = undefined
        await this.eventMediator.publish(new DestroyCommand())
    }
}
