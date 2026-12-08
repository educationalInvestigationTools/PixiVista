import { describe, expect, it } from 'vitest'
import {
    DEFAULT_METRICS_CHART_INTERVAL_MS,
    DEFAULT_METRICS_DISPLAY_INTERVAL_MS,
    MAX_METRICS_CHART_INTERVAL_MS,
    MAX_METRICS_DISPLAY_INTERVAL_MS,
    MetricsChartIntervalError,
    MetricsDisplayIntervalError,
    metricsCanvasMaxFps,
    MIN_METRICS_CHART_INTERVAL_MS,
    MIN_METRICS_DISPLAY_INTERVAL_MS,
    normalizeMetricsChartIntervalMs,
    normalizeMetricsDisplayIntervalMs,
} from '@/metricsComponent/domain/metricsDisplay'

describe('normalizeMetricsDisplayIntervalMs', () => {
    it('uses the one-second readout default when no value is provided', () => {
        expect(DEFAULT_METRICS_DISPLAY_INTERVAL_MS).toBe(1000)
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

describe('normalizeMetricsChartIntervalMs', () => {
    it('uses the 33 ms chart default when no value is provided', () => {
        expect(DEFAULT_METRICS_CHART_INTERVAL_MS).toBe(33)
        expect(normalizeMetricsChartIntervalMs()).toBe(DEFAULT_METRICS_CHART_INTERVAL_MS)
    })

    it('keeps a valid custom interval', () => {
        expect(normalizeMetricsChartIntervalMs(50)).toBe(50)
        expect(normalizeMetricsChartIntervalMs(MIN_METRICS_CHART_INTERVAL_MS)).toBe(
            MIN_METRICS_CHART_INTERVAL_MS,
        )
        expect(normalizeMetricsChartIntervalMs(MAX_METRICS_CHART_INTERVAL_MS)).toBe(
            MAX_METRICS_CHART_INTERVAL_MS,
        )
    })

    it('rounds fractional intervals', () => {
        expect(normalizeMetricsChartIntervalMs(33.4)).toBe(33)
        expect(normalizeMetricsChartIntervalMs(33.6)).toBe(34)
    })

    it('throws for non-finite, non-positive, and out-of-range values', () => {
        expect(() => normalizeMetricsChartIntervalMs(Number.NaN)).toThrow(MetricsChartIntervalError)
        expect(() => normalizeMetricsChartIntervalMs(Number.POSITIVE_INFINITY)).toThrow(
            MetricsChartIntervalError,
        )
        expect(() => normalizeMetricsChartIntervalMs(0)).toThrow(MetricsChartIntervalError)
        expect(() => normalizeMetricsChartIntervalMs(-100)).toThrow(MetricsChartIntervalError)
        expect(() => normalizeMetricsChartIntervalMs(1)).toThrow(MetricsChartIntervalError)
        expect(() => normalizeMetricsChartIntervalMs(MAX_METRICS_CHART_INTERVAL_MS + 1)).toThrow(
            MetricsChartIntervalError,
        )
    })
})

describe('metricsCanvasMaxFps', () => {
    it('never renders slower than the chart cadence', () => {
        expect(metricsCanvasMaxFps(16)).toBe(63)
        expect(metricsCanvasMaxFps(33)).toBe(31)
        expect(metricsCanvasMaxFps(250)).toBe(4)
        expect(metricsCanvasMaxFps(500)).toBe(2)
        expect(metricsCanvasMaxFps(1000)).toBe(2)
        expect(metricsCanvasMaxFps(2000)).toBe(2)
    })

    it('rejects an invalid interval', () => {
        expect(() => metricsCanvasMaxFps(0)).toThrow(MetricsChartIntervalError)
        expect(() => metricsCanvasMaxFps(Number.NaN)).toThrow(MetricsChartIntervalError)
    })
})
