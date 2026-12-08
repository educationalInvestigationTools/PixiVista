import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import { MetricsObserver } from '@/metricsComponent/domain/metricsObserver'
import { MetricsState, type MetricsSample } from '@/metricsComponent/domain/metricsState'

function buildSample(timestampMs: number): MetricsSample {
    return {
        timestampMs,
        refreshRateFps: 60,
        averageRefreshRateFps: 60,
        frameTimeMs: 16.67,
        cpuRenderTimeMs: 0.5,
        inputToSubmitMs: null,
    }
}

function buildObserver(displayIntervalMs: number) {
    const state = new MetricsState(60_000)
    state.pushSample(buildSample(1_000))
    const updateCharts = vi.fn()
    const componentApi = { updateCharts } as unknown as MetricsComponentApi
    const observer = new MetricsObserver(state, componentApi, displayIntervalMs)
    return { observer, updateCharts, state }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('MetricsObserver display cadence', () => {
    it('updates the charts once per second by default', async () => {
        const { observer, updateCharts } = buildObserver(1000)
        await observer.init()

        await vi.advanceTimersByTimeAsync(999)
        expect(updateCharts).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(1)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        // No new sample: the observer must not redraw on the next tick.
        await vi.advanceTimersByTimeAsync(1000)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await observer.destroy()
    })

    it('honors a two-second display interval', async () => {
        const { observer, updateCharts } = buildObserver(2000)
        await observer.init()

        await vi.advanceTimersByTimeAsync(1999)
        expect(updateCharts).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(1)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await observer.destroy()
    })

    it('stops updating after destroy', async () => {
        const { observer, updateCharts, state } = buildObserver(1000)
        await observer.init()

        await vi.advanceTimersByTimeAsync(1000)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await observer.destroy()
        state.pushSample(buildSample(2_000))
        await vi.advanceTimersByTimeAsync(5_000)

        expect(updateCharts).toHaveBeenCalledTimes(1)
    })
})
