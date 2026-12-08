import { RenderManager } from '@/core/rendering/renderManager'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { MetricsState, type MetricsSample } from '@/metricsComponent/domain/metricsState'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import {
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    metricsCanvasMaxFps,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'
import { AddPerformanceMetricsCommandEventLabel, type AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { EventMediator } from '@/utils/eventMediator'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'

export type MetricsContainerLifecycle = 'idle' | 'initializing' | 'initialized' | 'destroyed'

export class MetricsContainer {
    readonly eventMediator: EventMediator = new EventMediator()
    private metricsObserver?: MetricsObserver
    private renderManager?: RenderManager
    private lifecycle: MetricsContainerLifecycle = 'idle'
    private destroyed = false
    private latestMetrics?: PerformanceMetrics
    private onDisplay?: (metrics: PerformanceMetrics | undefined) => void
    private displayedOnce = false

    async init(
        htmlElement: HTMLElement,
        displayIntervalMs: number = DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
        onDisplay?: (metrics: PerformanceMetrics | undefined) => void,
        initialMetrics?: PerformanceMetrics,
    ) {
        if (this.lifecycle !== 'idle') {
            throw new Error('MetricsContainer.init() can only be called once')
        }
        this.lifecycle = 'initializing'
        this.onDisplay = onDisplay
        const normalizedDisplayIntervalMs = normalizeMetricsDisplayIntervalMs(displayIntervalMs)
        const windowMs = 1000 * 60
        const renderManager = new RenderManager(
            htmlElement,
            this.eventMediator,
            {
                maxFps: metricsCanvasMaxFps(normalizedDisplayIntervalMs),
                publishMetrics: false,
            },
        )
        this.renderManager = renderManager

        try {
            const componentApi = new MetricsComponentApi(this.eventMediator, windowMs)
            await renderManager.init(componentApi.Component)
            if (this.destroyed) {
                return
            }

            const target = htmlElement.querySelector('canvas')
            target!.style.touchAction = 'auto'

            const state = new MetricsState(windowMs)
            if (initialMetrics) {
                this.pushMetrics(state, initialMetrics)
            }

            this.metricsObserver = new MetricsObserver(
                state,
                componentApi,
                normalizedDisplayIntervalMs,
                () => this.displayLatest(),
            )
            this.eventMediator.addHandler<AddPerformanceMetricsCommand>(
                AddPerformanceMetricsCommandEventLabel,
                async (command) => {
                    const performanceMetrics = command.performanceMetrics
                    this.latestMetrics = performanceMetrics
                    state.pushSample(this.toSample(performanceMetrics))
                    if (!this.displayedOnce) {
                        void this.metricsObserver?.refreshNow()
                    }
                },
            )
            await this.metricsObserver.init()
            if (this.destroyed) {
                return
            }
            this.lifecycle = 'initialized'
        } catch (error) {
            await this.destroy()
            throw error
        }
    }

    private toSample(performanceMetrics: PerformanceMetrics): MetricsSample {
        return {
            timestampMs: performanceMetrics.observedAt.getTime(),
            refreshRateFps: performanceMetrics.refreshRateFps,
            averageRefreshRateFps: performanceMetrics.averageRefreshRateFps,
            frameTimeMs: performanceMetrics.frameTimeMs,
            cpuRenderTimeMs: performanceMetrics.cpuRenderTimeMs,
            inputToSubmitMs: performanceMetrics.inputToSubmitMs,
        }
    }

    private pushMetrics(state: MetricsState, performanceMetrics: PerformanceMetrics) {
        this.latestMetrics = performanceMetrics
        state.pushSample(this.toSample(performanceMetrics))
    }

    private displayLatest() {
        if (this.latestMetrics === undefined) {
            return
        }
        this.displayedOnce = true
        this.onDisplay?.(this.latestMetrics)
    }

    async destroy() {
        if (this.destroyed) {
            return
        }
        this.destroyed = true
        this.lifecycle = 'destroyed'
        await this.metricsObserver?.destroy()
        this.metricsObserver = undefined
        this.renderManager?.destroy()
        this.renderManager = undefined
        this.latestMetrics = undefined
        this.onDisplay = undefined
        this.eventMediator.handlers.clear()
    }
}
