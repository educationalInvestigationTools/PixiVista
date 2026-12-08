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

function buildObserver(displayIntervalMs?: number) {
    const state = new MetricsState(60_000)
    state.pushSample(buildSample(1_000))
    const updateCharts = vi.fn()
    const onDisplayed = vi.fn()
    const componentApi = { updateCharts } as unknown as MetricsComponentApi
    const observer =
        displayIntervalMs === undefined
            ? new MetricsObserver(state, componentApi, undefined, onDisplayed)
            : new MetricsObserver(state, componentApi, displayIntervalMs, onDisplayed)
    return { observer, updateCharts, onDisplayed, state }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('MetricsObserver display cadence', () => {
    it('paints immediately and then updates once per second by default', async () => {
        const { observer, updateCharts, onDisplayed, state } = buildObserver()
        await observer.init()

        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(onDisplayed).toHaveBeenCalledTimes(1)
        expect(updateCharts).toHaveBeenLastCalledWith(state.CurrentChartsState)

        state.pushSample(buildSample(2_000))
        await vi.advanceTimersByTimeAsync(999)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await vi.advanceTimersByTimeAsync(1)
        expect(updateCharts).toHaveBeenCalledTimes(2)

        await vi.advanceTimersByTimeAsync(1000)
        expect(updateCharts).toHaveBeenCalledTimes(2)

        await observer.destroy()
        expect(vi.getTimerCount()).toBe(0)
    })

    it('honors a two-second display interval', async () => {
        const { observer, updateCharts, state } = buildObserver(2000)
        await observer.init()
        expect(updateCharts).toHaveBeenCalledTimes(1)

        state.pushSample(buildSample(2_000))
        await vi.advanceTimersByTimeAsync(1999)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await vi.advanceTimersByTimeAsync(1)
        expect(updateCharts).toHaveBeenCalledTimes(2)

        await observer.destroy()
    })

    it('does not create duplicate timers when initialized twice', async () => {
        const { observer, updateCharts, state } = buildObserver(1000)
        await observer.init()
        await vi.advanceTimersByTimeAsync(0)
        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(1)

        state.pushSample(buildSample(2_000))
        await observer.init()
        await vi.advanceTimersByTimeAsync(0)
        expect(updateCharts).toHaveBeenCalledTimes(2)
        expect(vi.getTimerCount()).toBe(1)

        state.pushSample(buildSample(3_000))
        await vi.advanceTimersByTimeAsync(1000)
        expect(updateCharts).toHaveBeenCalledTimes(3)

        await observer.destroy()
    })

    it('stops updating after destroy', async () => {
        const { observer, updateCharts, state } = buildObserver(1000)
        await observer.init()
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await observer.destroy()
        state.pushSample(buildSample(2_000))
        await vi.advanceTimersByTimeAsync(5_000)

        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('can force an immediate display without waiting for a new timestamp', async () => {
        const { observer, updateCharts } = buildObserver(1000)
        await observer.init()
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await observer.refreshNow()
        expect(updateCharts).toHaveBeenCalledTimes(2)

        await observer.destroy()
    })
})
