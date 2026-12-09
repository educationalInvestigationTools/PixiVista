import { Observer, type ObserverErrorHandler } from '@/core/observer'
import type { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import {
    DEFAULT_METRICS_CHART_INTERVAL_MS,
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
} from '@/metricsComponent/domain/metricsDisplay'
import type { MetricsState } from '@/metricsComponent/domain/metricsState'
import { areEqual, clone, type MetricsTimeStamp } from '@/metricsComponent/domain/metricsTimeStamp'

export class MetricsObserver extends Observer<MetricsTimeStamp> {
    private readonly state: MetricsState
    private readonly componentApi: MetricsComponentApi
    private readonly readoutIntervalMs: number
    private readonly onDisplayed?: () => void
    private lastReadoutAtMs: number | null = null
    private forceReadout = false

    constructor(
        state: MetricsState,
        componentApi: MetricsComponentApi,
        onError: ObserverErrorHandler,
        chartIntervalMs: number = DEFAULT_METRICS_CHART_INTERVAL_MS,
        readoutIntervalMs: number = DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
        onDisplayed?: () => void,
    ) {
        super({
            areEqual,
            clone,
            currentValue: () => {
                return { timeStampMs: state.TimeStampMs }
            },
            onError,
            refreshIntervalMs: chartIntervalMs,
        })
        this.componentApi = componentApi
        this.state = state
        this.readoutIntervalMs = readoutIntervalMs
        this.onDisplayed = onDisplayed
    }

    override async refreshNow(): Promise<void> {
        // The container forces a refresh when the first live sample arrives.
        // That sample must reach the header immediately, without waiting for
        // the readout throttle window.
        this.forceReadout = true
        await super.refreshNow()
    }

    update(_currentObserved: MetricsTimeStamp): Promise<void> {
        const showReadout = this.shouldShowReadout()
        this.componentApi.updateCharts(this.state.CurrentChartsState, showReadout)
        if (showReadout) {
            this.onDisplayed?.()
        }
        return Promise.resolve()
    }

    private shouldShowReadout(): boolean {
        const now = Date.now()
        const due =
            this.forceReadout ||
            this.lastReadoutAtMs === null ||
            now - this.lastReadoutAtMs >= this.readoutIntervalMs
        if (due) {
            this.lastReadoutAtMs = now
        }
        this.forceReadout = false
        return due
    }
}
