// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { useThrottledMetricsDisplay } from '@/metricsComponent/presentation/utils/useThrottledMetricsDisplay'

function buildMetrics(frameTimeMs: number): PerformanceMetrics {
    return {
        refreshRateFps: 1000 / frameTimeMs,
        averageRefreshRateFps: 1000 / frameTimeMs,
        frameTimeMs,
        cpuRenderTimeMs: 0.5,
        inputToSubmitMs: null,
        sizeData: { width: 800, height: 400 },
        resolution: 2,
        observedAt: new Date(0),
    }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('useThrottledMetricsDisplay', () => {
    it('shows the first sample immediately and then throttles updates', async () => {
        const display = useThrottledMetricsDisplay(1000)
        const first = buildMetrics(16)
        const second = buildMetrics(32)

        display.push(first)
        display.start()
        expect(display.displayed.value).toBe(first)

        display.push(second)
        await vi.advanceTimersByTimeAsync(999)
        expect(display.displayed.value).toBe(first)

        await vi.advanceTimersByTimeAsync(1)
        expect(display.displayed.value).toBe(second)

        display.stop()
    })

    it('shows the first sample immediately when it arrives after start', () => {
        const display = useThrottledMetricsDisplay(1000)
        const first = buildMetrics(16)

        display.start()
        expect(display.displayed.value).toBeUndefined()

        display.push(first)
        expect(display.displayed.value).toBe(first)

        display.stop()
    })

    it('does not update after stop', async () => {
        const display = useThrottledMetricsDisplay(1000)
        const first = buildMetrics(16)
        const second = buildMetrics(32)

        display.push(first)
        display.start()
        display.push(second)
        display.stop()

        await vi.advanceTimersByTimeAsync(5000)
        expect(display.displayed.value).toBe(first)
    })

    it('honors a two-second interval', async () => {
        const display = useThrottledMetricsDisplay(2000)
        const first = buildMetrics(16)
        const second = buildMetrics(32)

        display.push(first)
        display.start()
        display.push(second)

        await vi.advanceTimersByTimeAsync(1999)
        expect(display.displayed.value).toBe(first)

        await vi.advanceTimersByTimeAsync(1)
        expect(display.displayed.value).toBe(second)

        display.stop()
    })
})
