import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { normalizeMetricsDisplayIntervalMs } from '@/metricsComponent/domain/metricsDisplay'
import { shallowRef, type ShallowRef } from 'vue'

export type ThrottledMetricsDisplay = {
    readonly displayed: ShallowRef<PerformanceMetrics | undefined>
    push: (metrics: PerformanceMetrics) => void
    start: () => void
    stop: () => void
}

/**
 * Keeps the latest metrics sample for the data path while exposing a sample
 * that changes at most once per display interval. The first available sample
 * is shown immediately so the panel does not stay on its waiting state for a
 * full interval.
 */
export function useThrottledMetricsDisplay(intervalMs: number): ThrottledMetricsDisplay {
    const interval = normalizeMetricsDisplayIntervalMs(intervalMs)
    const latest = shallowRef<PerformanceMetrics | undefined>(undefined)
    const displayed = shallowRef<PerformanceMetrics | undefined>(undefined)
    let timer: number | null = null
    let started = false

    function displayLatest() {
        if (latest.value !== undefined) {
            displayed.value = latest.value
        }
    }

    function stop() {
        started = false
        if (timer === null) {
            return
        }
        window.clearInterval(timer)
        timer = null
    }

    function start() {
        stop()
        started = true
        displayLatest()
        timer = window.setInterval(displayLatest, interval)
    }

    function push(metrics: PerformanceMetrics) {
        latest.value = metrics
        if (started && displayed.value === undefined) {
            displayed.value = metrics
        }
    }

    return {
        displayed,
        push,
        start,
        stop,
    }
}
