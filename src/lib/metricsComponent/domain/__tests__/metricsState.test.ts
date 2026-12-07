import { describe, expect, it } from 'vitest'
import {
    decimateSamples,
    MetricsState,
    type MetricsSample,
} from '@/metricsComponent/domain/metricsState'
import type {
    MetricsChartPoints,
    MetricsSeriesPoints,
} from '@/metricsComponent/domain/types/metricsSeries'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'

const WINDOW_MS = 1000

function sample(overrides: Partial<MetricsSample> & { timestampMs: number }): MetricsSample {
    return {
        refreshRateFps: 60,
        averageRefreshRateFps: 60,
        frameTimeMs: 16.7,
        cpuRenderTimeMs: 0.3,
        inputToSubmitMs: 4,
        ...overrides,
    }
}

function seriesById(chart: MetricsChartPoints, id: string): MetricsSeriesPoints {
    const series = chart.series.find((candidate) => candidate.id === id)
    if (series === undefined) {
        throw new Error(`Missing series ${id}`)
    }
    return series
}

function yValues(series: MetricsSeriesPoints) {
    return series.points.map((point) => (point === null ? null : point.y))
}

describe('MetricsState multi-series charts', () => {
    it('returns an empty state with ordered series and zeroed ranges', () => {
        const state = new MetricsState(WINDOW_MS)

        const charts = state.CurrentChartsState

        expect(charts.fps.series.map((series) => series.id)).toEqual([
            MetricsSeriesIds.refreshRate,
            MetricsSeriesIds.averageRefreshRate,
        ])
        expect(charts.time.series.map((series) => series.id)).toEqual([
            MetricsSeriesIds.frameTime,
            MetricsSeriesIds.cpuRenderTime,
            MetricsSeriesIds.inputToSubmit,
        ])
        for (const series of [...charts.fps.series, ...charts.time.series]) {
            expect(series.points).toEqual([])
            expect(series.currentValue).toBeNull()
        }
        expect(charts.fps.minValue).toBe(0)
        expect(charts.fps.maxValue).toBe(0)
        expect(charts.time.minValue).toBe(0)
        expect(charts.time.maxValue).toBe(0)
    })

    it('normalizes timestamps against the rolling window', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 0,
                refreshRateFps: 30,
                averageRefreshRateFps: 35,
                frameTimeMs: 10,
            }),
        )
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 60,
                averageRefreshRateFps: 55,
                frameTimeMs: 20,
            }),
        )

        const fps = state.CurrentChartsState.fps
        const rawSeries = seriesById(fps, MetricsSeriesIds.refreshRate)
        const averageSeries = seriesById(fps, MetricsSeriesIds.averageRefreshRate)

        expect(rawSeries.points).toEqual([
            { x: 0, y: 30 },
            { x: 1, y: 60 },
        ])
        expect(averageSeries.points).toEqual([
            { x: 0, y: 35 },
            { x: 1, y: 55 },
        ])
    })

    it('uses one shared range per plot across all of its series', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 50,
                averageRefreshRateFps: 70,
                frameTimeMs: 10,
                cpuRenderTimeMs: 30,
                inputToSubmitMs: 5,
            }),
        )

        const charts = state.CurrentChartsState

        expect(charts.fps.minValue).toBe(0)
        expect(charts.fps.maxValue).toBe(70)
        expect(charts.time.minValue).toBe(0)
        expect(charts.time.maxValue).toBe(30)
    })

    it('keeps a usable axis range when every value is zero', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 0,
                averageRefreshRateFps: 0,
                frameTimeMs: 0,
                cpuRenderTimeMs: 0,
                inputToSubmitMs: 0,
            }),
        )

        const charts = state.CurrentChartsState

        expect(charts.fps.maxValue).toBe(1)
        expect(charts.time.maxValue).toBe(1)
    })

    it('maps null input-to-submit samples to gaps in the input series only', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 900,
                inputToSubmitMs: 8,
            }),
        )
        state.pushSample(
            sample({
                timestampMs: 1000,
                inputToSubmitMs: null,
            }),
        )

        const time = state.CurrentChartsState.time

        expect(yValues(seriesById(time, MetricsSeriesIds.inputToSubmit))).toEqual([8, null])
        expect(seriesById(time, MetricsSeriesIds.inputToSubmit).currentValue).toBeNull()
        expect(yValues(seriesById(time, MetricsSeriesIds.frameTime))).toEqual([16.7, 16.7])
        expect(yValues(seriesById(time, MetricsSeriesIds.cpuRenderTime))).toEqual([0.3, 0.3])
    })

    it('recovers the input series after a gap', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(sample({ timestampMs: 900, inputToSubmitMs: null }))
        state.pushSample(sample({ timestampMs: 1000, inputToSubmitMs: 6 }))

        const inputSeries = seriesById(
            state.CurrentChartsState.time,
            MetricsSeriesIds.inputToSubmit,
        )

        expect(yValues(inputSeries)).toEqual([null, 6])
        expect(inputSeries.currentValue).toBe(6)
    })

    it('reports the latest value of every series as the current value', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(sample({ timestampMs: 900 }))
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 61,
                averageRefreshRateFps: 59.5,
                frameTimeMs: 16.4,
                cpuRenderTimeMs: 0.7,
                inputToSubmitMs: 3,
            }),
        )

        const charts = state.CurrentChartsState

        expect(seriesById(charts.fps, MetricsSeriesIds.refreshRate).currentValue).toBe(61)
        expect(seriesById(charts.fps, MetricsSeriesIds.averageRefreshRate).currentValue).toBe(59.5)
        expect(seriesById(charts.time, MetricsSeriesIds.frameTime).currentValue).toBe(16.4)
        expect(seriesById(charts.time, MetricsSeriesIds.cpuRenderTime).currentValue).toBe(0.7)
        expect(seriesById(charts.time, MetricsSeriesIds.inputToSubmit).currentValue).toBe(3)
    })

    it('drops samples outside the rolling window', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(sample({ timestampMs: 0, refreshRateFps: 10 }))
        state.pushSample(sample({ timestampMs: 1501, refreshRateFps: 60 }))

        const rawSeries = seriesById(state.CurrentChartsState.fps, MetricsSeriesIds.refreshRate)

        expect(rawSeries.points).toHaveLength(1)
        expect(rawSeries.points[0]).toEqual({ x: 1, y: 60 })
        expect(state.TimeStampMs).toBe(1501)
    })
})

describe('MetricsState decimation', () => {
    it('keeps the lowest FPS and the highest frame time in each bucket', () => {
        const samples = [
            sample({ timestampMs: 0, refreshRateFps: 60, frameTimeMs: 16 }),
            sample({ timestampMs: 1, refreshRateFps: 40, frameTimeMs: 18 }),
            sample({ timestampMs: 2, refreshRateFps: 58, frameTimeMs: 30 }),
            sample({ timestampMs: 3, refreshRateFps: 62, frameTimeMs: 17 }),
            sample({ timestampMs: 4, refreshRateFps: 61, frameTimeMs: 16.5 }),
        ]

        const decimated = decimateSamples(samples)

        expect(decimated.map((entry) => entry.timestampMs)).toEqual([1, 2, 4])
        expect(decimated.map((entry) => entry.refreshRateFps)).toEqual([40, 58, 61])
    })

    it('deduplicates a sample that is both extremes of its bucket', () => {
        const samples = [
            sample({ timestampMs: 0, refreshRateFps: 60, frameTimeMs: 16 }),
            sample({ timestampMs: 1, refreshRateFps: 55, frameTimeMs: 18 }),
            sample({ timestampMs: 2, refreshRateFps: 30, frameTimeMs: 40 }),
            sample({ timestampMs: 3, refreshRateFps: 62, frameTimeMs: 17 }),
            sample({ timestampMs: 4, refreshRateFps: 61, frameTimeMs: 16.5 }),
        ]

        const decimated = decimateSamples(samples)

        expect(decimated.map((entry) => entry.timestampMs)).toEqual([2, 4])
    })

    it('decimates every full bucket and always keeps the latest sample', () => {
        const samples = Array.from({ length: 10 }, (_, index) =>
            sample({
                timestampMs: index,
                refreshRateFps: 60 - index,
                frameTimeMs: 16 + index,
            }),
        )
        // Make the bucket extremes explicit instead of relying on monotonic input.
        samples[1]!.refreshRateFps = 10
        samples[3]!.frameTimeMs = 90
        samples[6]!.refreshRateFps = 20
        samples[8]!.frameTimeMs = 80
        samples[9]!.refreshRateFps = 50
        samples[9]!.frameTimeMs = 20

        const decimated = decimateSamples(samples)

        expect(decimated.map((entry) => entry.timestampMs)).toEqual([1, 3, 6, 8, 9])
    })

    it('returns an empty list for no samples', () => {
        expect(decimateSamples([])).toEqual([])
    })
})

describe('MetricsState compatibility view', () => {
    it('maps the raw FPS and CPU series to the legacy single-series points', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 900,
                refreshRateFps: 50,
                averageRefreshRateFps: 80,
                frameTimeMs: 10,
                cpuRenderTimeMs: 0.4,
            }),
        )
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 60,
                averageRefreshRateFps: 70,
                frameTimeMs: 20,
                cpuRenderTimeMs: 0.6,
            }),
        )

        const legacy = state.CurrentState

        expect(legacy.refreshRatePointsData.points).toEqual([
            { x: 0.9, y: 50 },
            { x: 1, y: 60 },
        ])
        expect(legacy.refreshRatePointsData.minValue).toBe(0)
        expect(legacy.refreshRatePointsData.maxValue).toBe(60)
        expect(legacy.refreshRatePointsData.currentValue).toBe(60)

        expect(legacy.renderTimePointsData.points).toEqual([
            { x: 0.9, y: 0.4 },
            { x: 1, y: 0.6 },
        ])
        expect(legacy.renderTimePointsData.minValue).toBe(0)
        expect(legacy.renderTimePointsData.maxValue).toBe(0.6)
        expect(legacy.renderTimePointsData.currentValue).toBe(0.6)
    })

    it('returns neutral legacy points when there are no samples', () => {
        const legacy = new MetricsState(WINDOW_MS).CurrentState

        expect(legacy.refreshRatePointsData).toEqual({
            points: [],
            minValue: 0,
            maxValue: 0,
            currentValue: 0,
        })
        expect(legacy.renderTimePointsData).toEqual({
            points: [],
            minValue: 0,
            maxValue: 0,
            currentValue: 0,
        })
    })

    it('guards a flat zero legacy range without changing normal ranges', () => {
        const state = new MetricsState(WINDOW_MS)
        state.pushSample(
            sample({
                timestampMs: 1000,
                refreshRateFps: 0,
                averageRefreshRateFps: 0,
                frameTimeMs: 0,
                cpuRenderTimeMs: 0,
                inputToSubmitMs: null,
            }),
        )

        const legacy = state.CurrentState

        expect(legacy.refreshRatePointsData.maxValue).toBe(1)
        expect(legacy.renderTimePointsData.maxValue).toBe(1)
    })
})
