import { describe, expect, it } from 'vitest'
import {
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    MAX_METRICS_DISPLAY_INTERVAL_MS,
    MIN_METRICS_DISPLAY_INTERVAL_MS,
    MetricsDisplayIntervalError,
    metricsCanvasMaxFps,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'

describe('normalizeMetricsDisplayIntervalMs', () => {
    it('uses the one-second default when no value is provided', () => {
        expect(normalizeMetricsDisplayIntervalMs()).toBe(DEFAULT_METRICS_DISPLAY_INTERVAL_MS)
    })

    it('keeps a valid custom interval', () => {
        expect(normalizeMetricsDisplayIntervalMs(2000)).toBe(2000)
        expect(normalizeMetricsDisplayIntervalMs(MIN_METRICS_DISPLAY_INTERVAL_MS)).toBe(
            MIN_METRICS_DISPLAY_INTERVAL_MS,
        )
        expect(normalizeMetricsDisplayIntervalMs(MAX_METRICS_DISPLAY_INTERVAL_MS)).toBe(
            MAX_METRICS_DISPLAY_INTERVAL_MS,
        )
    })

    it('rounds fractional intervals', () => {
        expect(normalizeMetricsDisplayIntervalMs(1000.4)).toBe(1000)
        expect(normalizeMetricsDisplayIntervalMs(1000.6)).toBe(1001)
    })

    it('throws for non-finite, non-positive, and out-of-range values', () => {
        expect(() => normalizeMetricsDisplayIntervalMs(Number.NaN)).toThrow(
            MetricsDisplayIntervalError,
        )
        expect(() => normalizeMetricsDisplayIntervalMs(Number.POSITIVE_INFINITY)).toThrow(
            MetricsDisplayIntervalError,
        )
        expect(() => normalizeMetricsDisplayIntervalMs(0)).toThrow(MetricsDisplayIntervalError)
        expect(() => normalizeMetricsDisplayIntervalMs(-100)).toThrow(MetricsDisplayIntervalError)
        expect(() => normalizeMetricsDisplayIntervalMs(1)).toThrow(MetricsDisplayIntervalError)
        expect(() =>
            normalizeMetricsDisplayIntervalMs(MAX_METRICS_DISPLAY_INTERVAL_MS + 1),
        ).toThrow(MetricsDisplayIntervalError)
    })
})

describe('metricsCanvasMaxFps', () => {
    it('never renders slower than the display cadence', () => {
        expect(metricsCanvasMaxFps(250)).toBe(4)
        expect(metricsCanvasMaxFps(500)).toBe(2)
        expect(metricsCanvasMaxFps(1000)).toBe(2)
        expect(metricsCanvasMaxFps(2000)).toBe(2)
    })

    it('rejects an invalid interval', () => {
        expect(() => metricsCanvasMaxFps(0)).toThrow(MetricsDisplayIntervalError)
        expect(() => metricsCanvasMaxFps(Number.NaN)).toThrow(MetricsDisplayIntervalError)
    })
})
