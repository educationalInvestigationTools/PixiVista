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
    }
}

function buildObserver(chartIntervalMs?: number, readoutIntervalMs?: number) {
    const state = new MetricsState(60_000)
    state.pushSample(buildSample(1_000))
    const updateCharts = vi.fn()
    const onDisplayed = vi.fn()
    const onError = vi.fn()
    const componentApi = { updateCharts } as unknown as MetricsComponentApi
    const observer = new MetricsObserver(
        state,
        componentApi,
        onError,
        chartIntervalMs,
        readoutIntervalMs,
        onDisplayed,
    )
    return { observer, updateCharts, onDisplayed, onError, state }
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
    it('updates charts every 33 ms by default while the readout stays at one second', async () => {
        const { observer, updateCharts, onDisplayed, state } = buildObserver()
        await observer.init()

        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(updateCharts).toHaveBeenLastCalledWith(state.CurrentChartsState, true)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        state.pushSample(buildSample(2_000))
        await vi.advanceTimersByTimeAsync(32)
        expect(updateCharts).toHaveBeenCalledTimes(1)

        await vi.advanceTimersByTimeAsync(1)
        expect(updateCharts).toHaveBeenCalledTimes(2)
        expect(updateCharts).toHaveBeenLastCalledWith(state.CurrentChartsState, false)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        // Keep new frames coming: the chart keeps updating but the readout
        // remains throttled until a full second has elapsed.
        for (let tick = 2; tick <= 30; tick++) {
            state.pushSample(buildSample(2_000 + tick))
            await vi.advanceTimersByTimeAsync(33)
        }
        expect(updateCharts).toHaveBeenCalledTimes(31)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        state.pushSample(buildSample(3_000))
        await vi.advanceTimersByTimeAsync(33)
        expect(updateCharts).toHaveBeenCalledTimes(32)
        expect(updateCharts).toHaveBeenLastCalledWith(state.CurrentChartsState, true)
        expect(onDisplayed).toHaveBeenCalledTimes(2)

        await observer.destroy()
        expect(vi.getTimerCount()).toBe(0)
    })

    it('honors a two-second chart interval', async () => {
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

    it('honors a custom readout interval', async () => {
        const { observer, updateCharts, onDisplayed, state } = buildObserver(33, 500)
        await observer.init()
        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        for (let tick = 1; tick <= 15; tick++) {
            state.pushSample(buildSample(2_000 + tick))
            await vi.advanceTimersByTimeAsync(33)
        }
        expect(updateCharts).toHaveBeenCalledTimes(16)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        state.pushSample(buildSample(3_000))
        await vi.advanceTimersByTimeAsync(33)
        expect(updateCharts).toHaveBeenCalledTimes(17)
        expect(onDisplayed).toHaveBeenCalledTimes(2)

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

    it('forces a chart and readout refresh on demand', async () => {
        const { observer, updateCharts, onDisplayed } = buildObserver(1000)
        await observer.init()
        expect(updateCharts).toHaveBeenCalledTimes(1)
        expect(onDisplayed).toHaveBeenCalledTimes(1)

        await observer.refreshNow()
        expect(updateCharts).toHaveBeenCalledTimes(2)
        expect(updateCharts).toHaveBeenLastCalledWith(expect.anything(), true)
        expect(onDisplayed).toHaveBeenCalledTimes(2)

        await observer.destroy()
    })
})
