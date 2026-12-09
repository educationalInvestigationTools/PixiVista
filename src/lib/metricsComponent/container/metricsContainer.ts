import {
    ComponentContainer,
    type CanvasTouchAction,
    type ContainerConfiguration,
    type ContainerContext,
} from '@/core/componentContainer'
import { RenderManager } from '@/core/rendering/renderManager'
import { AUTO_CANVAS_TOUCH_ACTION } from '@/core/types/canvasTouchAction'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import {
    AddPerformanceMetricsCommandEventLabel,
    type AddPerformanceMetricsCommand,
} from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import {
    metricsCanvasMaxFps,
    normalizeMetricsChartIntervalMs,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'
import type { ObserverErrorHandler } from '@/core/observer'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import { MetricsState, type MetricsSample } from '@/metricsComponent/domain/metricsState'

const WINDOW_MS = 1000 * 60

export type MetricsContainerOptions = {
    /**
     * Cadence for the rolling chart lines. Lower values scroll more smoothly,
     * at the cost of more repaints.
     */
    chartIntervalMs?: number
    /**
     * Cadence for the header readout and legend numbers. Slower values are
     * easier to read.
     */
    displayIntervalMs?: number
    onDisplay: (metrics: PerformanceMetrics) => void
    onError: ObserverErrorHandler
    initialMetrics?: PerformanceMetrics
}

export class MetricsContainer extends ComponentContainer<MetricsComponentApi> {
    private readonly chartIntervalMs: number
    private readonly displayIntervalMs: number
    private readonly onDisplay: (metrics: PerformanceMetrics) => void
    private readonly onError: ObserverErrorHandler
    private readonly initialMetrics?: PerformanceMetrics
    private latestMetrics?: PerformanceMetrics
    private displayedOnce = false

    constructor(options: MetricsContainerOptions) {
        super()
        this.chartIntervalMs = normalizeMetricsChartIntervalMs(options.chartIntervalMs)
        this.displayIntervalMs = normalizeMetricsDisplayIntervalMs(options.displayIntervalMs)
        this.onDisplay = options.onDisplay
        this.onError = options.onError
        this.initialMetrics = options.initialMetrics
    }

    protected get canvasTouchAction(): CanvasTouchAction {
        return AUTO_CANVAS_TOUCH_ACTION
    }

    protected createComponentApi(): MetricsComponentApi {
        return new MetricsComponentApi(this.eventMediator, WINDOW_MS)
    }

    protected createRenderManager(htmlElement: HTMLElement): RenderManager {
        return new RenderManager(htmlElement, this.eventMediator, {
            maxFps: metricsCanvasMaxFps(this.chartIntervalMs),
            publishMetrics: false,
        })
    }

    protected configure({
        componentApi,
    }: ContainerContext<MetricsComponentApi>): ContainerConfiguration {
        const state = new MetricsState(WINDOW_MS)
        if (this.initialMetrics) {
            this.pushMetrics(state, this.initialMetrics)
        }

        const observer = new MetricsObserver(
            state,
            componentApi,
            this.onError,
            this.chartIntervalMs,
            this.displayIntervalMs,
            () => this.displayLatest(),
        )

        this.eventMediator.addHandler<AddPerformanceMetricsCommand>(
            AddPerformanceMetricsCommandEventLabel,
            async (command) => {
                const performanceMetrics = command.performanceMetrics
                this.latestMetrics = performanceMetrics
                state.pushSample(this.toSample(performanceMetrics))
                if (!this.displayedOnce) {
                    void observer.refreshNow()
                }
            },
        )

        return { observers: [observer] }
    }

    private toSample(performanceMetrics: PerformanceMetrics): MetricsSample {
        return {
            timestampMs: performanceMetrics.observedAt.getTime(),
            refreshRateFps: performanceMetrics.refreshRateFps,
            averageRefreshRateFps: performanceMetrics.averageRefreshRateFps,
            frameTimeMs: performanceMetrics.frameTimeMs,
            cpuRenderTimeMs: performanceMetrics.cpuRenderTimeMs,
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
        this.onDisplay(this.latestMetrics)
    }
}
