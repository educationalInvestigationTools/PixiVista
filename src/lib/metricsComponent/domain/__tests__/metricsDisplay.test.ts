import { describe, expect, it } from 'vitest'
import {
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    MIN_METRICS_DISPLAY_INTERVAL_MS,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'

describe('normalizeMetricsDisplayIntervalMs', () => {
    it('uses the one-second default when no value is provided', () => {
        expect(normalizeMetricsDisplayIntervalMs()).toBe(DEFAULT_METRICS_DISPLAY_INTERVAL_MS)
    })

    it('keeps a valid custom interval', () => {
        expect(normalizeMetricsDisplayIntervalMs(2000)).toBe(2000)
    })

    it('clamps invalid or too-small values to the minimum', () => {
        expect(normalizeMetricsDisplayIntervalMs(0)).toBe(MIN_METRICS_DISPLAY_INTERVAL_MS)
        expect(normalizeMetricsDisplayIntervalMs(-100)).toBe(MIN_METRICS_DISPLAY_INTERVAL_MS)
    })

    it('falls back to the default for non-finite values', () => {
        expect(normalizeMetricsDisplayIntervalMs(Number.NaN)).toBe(
            DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
        )
        expect(normalizeMetricsDisplayIntervalMs(Number.POSITIVE_INFINITY)).toBe(
            DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
        )
    })

    it('rounds fractional intervals', () => {
        expect(normalizeMetricsDisplayIntervalMs(1000.4)).toBe(1000)
        expect(normalizeMetricsDisplayIntervalMs(1000.6)).toBe(1001)
    })
})
