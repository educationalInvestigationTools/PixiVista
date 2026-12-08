import { RenderManager } from '@/core/rendering/renderManager'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { MetricsState, type MetricsSample } from '@/metricsComponent/domain/metricsState'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import {
    metricsCanvasMaxFps,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'
import {
    AddPerformanceMetricsCommandEventLabel,
    type AddPerformanceMetricsCommand,
} from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { EventMediator } from '@/utils/eventMediator'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'

type MetricsContainerLifecycle = 'idle' | 'initializing' | 'initialized' | 'destroyed'

export type MetricsContainerInitOptions = {
    htmlElement: HTMLElement
    displayIntervalMs?: number
    onDisplay?: (metrics: PerformanceMetrics) => void
    initialMetrics?: PerformanceMetrics
}

export class MetricsContainer {
    readonly eventMediator: EventMediator = new EventMediator()
    private metricsObserver?: MetricsObserver
    private renderManager?: RenderManager
    private componentApi?: MetricsComponentApi
    private lifecycle: MetricsContainerLifecycle = 'idle'
    private latestMetrics?: PerformanceMetrics
    private onDisplay?: (metrics: PerformanceMetrics) => void
    private displayedOnce = false

    private get isDestroyed(): boolean {
        return this.lifecycle === 'destroyed'
    }

    async init(options: MetricsContainerInitOptions) {
        if (this.lifecycle !== 'idle') {
            throw new Error(
                `MetricsContainer.init() requires an idle container, current state: ${this.lifecycle}`,
            )
        }

        const normalizedDisplayIntervalMs = normalizeMetricsDisplayIntervalMs(
            options.displayIntervalMs,
        )
        const maxFps = metricsCanvasMaxFps(normalizedDisplayIntervalMs)

        this.lifecycle = 'initializing'
        this.onDisplay = options.onDisplay
        const windowMs = 1000 * 60
        const renderManager = new RenderManager(options.htmlElement, this.eventMediator, {
            maxFps,
            publishMetrics: false,
        })
        this.renderManager = renderManager

        try {
            const componentApi = new MetricsComponentApi(this.eventMediator, windowMs)
            this.componentApi = componentApi
            await renderManager.init(componentApi.Component)
            if (this.isDestroyed) {
                return
            }

            const target = options.htmlElement.querySelector('canvas')
            target!.style.touchAction = 'auto'

            const state = new MetricsState(windowMs)
            if (options.initialMetrics) {
                this.pushMetrics(state, options.initialMetrics)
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
            if (this.isDestroyed) {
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
        if (this.isDestroyed) {
            return
        }
        this.lifecycle = 'destroyed'
        try {
            await this.metricsObserver?.destroy()
        } finally {
            this.metricsObserver = undefined
            try {
                this.componentApi?.Component.destroy()
            } finally {
                this.componentApi = undefined
                this.renderManager?.destroy()
                this.renderManager = undefined
                this.latestMetrics = undefined
                this.onDisplay = undefined
                this.eventMediator.removeAllHandlers()
            }
        }
    }
}
