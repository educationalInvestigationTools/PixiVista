import { Observer } from '@/core/observer'
import type { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import { DEFAULT_METRICS_DISPLAY_INTERVAL_MS } from '@/metricsComponent/domain/metricsDisplay'
import type { MetricsState } from '@/metricsComponent/domain/metricsState'
import { areEqual, clone, type MetricsTimeStamp } from '@/metricsComponent/domain/metricsTimeStamp'

export class MetricsObserver extends Observer<MetricsTimeStamp> {
    private readonly state: MetricsState
    private readonly componentApi: MetricsComponentApi
    private readonly onDisplayed?: () => void

    constructor(
        state: MetricsState,
        componentApi: MetricsComponentApi,
        displayIntervalMs: number = DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
        onDisplayed?: () => void,
    ) {
        super(
            areEqual,
            clone,
            () => {
                return { timeStampMs: state.TimeStampMs }
            },
            displayIntervalMs,
        )
        this.componentApi = componentApi
        this.state = state
        this.onDisplayed = onDisplayed
    }

    update(_currentObserved: MetricsTimeStamp): Promise<void> {
        const currentChartsState = this.state.CurrentChartsState
        this.componentApi.updateCharts(currentChartsState)
        this.onDisplayed?.()
        return Promise.resolve()
    }
}
