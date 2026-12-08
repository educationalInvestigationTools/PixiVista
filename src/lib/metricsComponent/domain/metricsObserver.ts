import { Observer } from "@/core/observer";
import type { MetricsComponentApi } from "@/metricsComponent/domain/metricsComponentApi";
import {
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    normalizeMetricsDisplayIntervalMs,
} from "@/metricsComponent/domain/metricsDisplay";
import type { MetricsState } from "@/metricsComponent/domain/metricsState";
import { areEqual, clone, type MetricsTimeStamp } from "@/metricsComponent/domain/metricsTimeStamp";

export class MetricsObserver extends Observer<MetricsTimeStamp> {
    private readonly state: MetricsState
    private readonly componentApi: MetricsComponentApi
    constructor(
        state: MetricsState,
        componentApi: MetricsComponentApi,
        displayIntervalMs: number = DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    ) {
        super(
            areEqual,
            clone,
            () => { return { timeStampMs: state.TimeStampMs } },
            1000 / normalizeMetricsDisplayIntervalMs(displayIntervalMs),
        )
        this.componentApi = componentApi
        this.state = state
    }

    update(_currentObserved: MetricsTimeStamp): Promise<void> {
        const currentChartsState = this.state.CurrentChartsState
        this.componentApi.updateCharts(currentChartsState)
        return Promise.resolve()
    }

    async destroy(): Promise<void> {
        this.stop()
    }
}
