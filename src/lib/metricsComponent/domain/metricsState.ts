import type { Point2D } from '@/core/types/point2D'
import type { PointsData } from '@/metricsComponent/domain/types/pointsData'
import type { MetricsPoints } from '@/metricsComponent/domain/types/metricsPoints'
import type { MetricsChartsState } from '@/metricsComponent/domain/types/metricsChartsState'
import {
    MetricsSeriesIds,
    type MetricsChartPoints,
    type MetricsSeriesPoints,
} from '@/metricsComponent/domain/types/metricsSeries'

export type MetricsSample = {
    timestampMs: number
    refreshRateFps: number
    averageRefreshRateFps: number
    frameTimeMs: number
    cpuRenderTimeMs: number
    inputToSubmitMs: number | null
}

type SeriesDefinition = {
    id: string
    getValue: (sample: MetricsSample) => number | null
}

const fpsSeriesDefinitions: readonly SeriesDefinition[] = [
    {
        id: MetricsSeriesIds.refreshRate,
        getValue: (sample) => sample.refreshRateFps,
    },
    {
        id: MetricsSeriesIds.averageRefreshRate,
        getValue: (sample) => sample.averageRefreshRateFps,
    },
]

const timeSeriesDefinitions: readonly SeriesDefinition[] = [
    {
        id: MetricsSeriesIds.frameTime,
        getValue: (sample) => sample.frameTimeMs,
    },
    {
        id: MetricsSeriesIds.cpuRenderTime,
        getValue: (sample) => sample.cpuRenderTimeMs,
    },
    {
        id: MetricsSeriesIds.inputToSubmit,
        getValue: (sample) => sample.inputToSubmitMs,
    },
]

/**
 * Samples grouped together before decimation. Each bucket keeps its FPS
 * minimum and its frame-time maximum so spikes survive downsampling.
 */
export const METRICS_SAMPLE_BUCKET_SIZE = 5

function clamp(value: number, minValue: number, maxValue: number) {
    if (value < minValue) {
        return minValue
    }
    if (value > maxValue) {
        return maxValue
    }
    return value
}

function selectBucketSamples(bucket: readonly MetricsSample[]): MetricsSample[] {
    if (bucket.length === 0) {
        return []
    }

    let lowestFps = bucket[0]!
    let highestFrameTime = bucket[0]!
    for (const sample of bucket) {
        if (sample.refreshRateFps < lowestFps.refreshRateFps) {
            lowestFps = sample
        }
        if (sample.frameTimeMs > highestFrameTime.frameTimeMs) {
            highestFrameTime = sample
        }
    }

    if (lowestFps === highestFrameTime) {
        return [lowestFps]
    }
    return lowestFps.timestampMs <= highestFrameTime.timestampMs
        ? [lowestFps, highestFrameTime]
        : [highestFrameTime, lowestFps]
}

/**
 * Bucket decimation for the rolling window. Extremes are emitted in
 * chronological order and the latest sample is always kept so the chart
 * endpoint and the current value agree.
 */
export function decimateSamples(samples: readonly MetricsSample[]): MetricsSample[] {
    if (samples.length === 0) {
        return []
    }

    const decimated: MetricsSample[] = []
    for (let start = 0; start < samples.length; start += METRICS_SAMPLE_BUCKET_SIZE) {
        decimated.push(
            ...selectBucketSamples(samples.slice(start, start + METRICS_SAMPLE_BUCKET_SIZE)),
        )
    }

    const latestSample = samples[samples.length - 1]!
    if (decimated[decimated.length - 1] !== latestSample) {
        decimated.push(latestSample)
    }
    return decimated
}

export class MetricsState {
    private samples: MetricsSample[] = []
    private readonly windowMs: number

    constructor(windowMs: number) {
        this.windowMs = windowMs
    }

    pushSample(sample: MetricsSample) {
        this.samples.push(sample)
        this.trimSamples()
    }

    private trimSamples() {
        if (this.samples.length === 0) {
            return
        }
        const latestTimestamp = this.samples[this.samples.length - 1]!.timestampMs
        const cutoff = latestTimestamp - this.windowMs
        while (this.samples.length > 0 && this.samples[0]!.timestampMs < cutoff) {
            this.samples.shift()
        }
    }

    get TimeStampMs() {
        return this.samples.length === 0
            ? Date.now()
            : this.samples[this.samples.length - 1]!.timestampMs
    }

    /**
     * Compatibility view for the untouched single-series rendering layer.
     * The integration replaces this with {@link CurrentChartsState}.
     */
    get CurrentState(): MetricsPoints {
        const charts = this.CurrentChartsState
        const refreshRateSeries = charts.fps.series.find(
            (series) => series.id === MetricsSeriesIds.refreshRate,
        )
        const cpuRenderTimeSeries = charts.time.series.find(
            (series) => series.id === MetricsSeriesIds.cpuRenderTime,
        )
        return {
            refreshRatePointsData: this.buildCompatibilityPoints(refreshRateSeries),
            renderTimePointsData: this.buildCompatibilityPoints(cpuRenderTimeSeries),
        }
    }

    get CurrentChartsState(): MetricsChartsState {
        const decimatedSamples = decimateSamples(this.samples)
        return {
            fps: this.buildChartPoints(decimatedSamples, fpsSeriesDefinitions),
            time: this.buildChartPoints(decimatedSamples, timeSeriesDefinitions),
        }
    }

    private buildChartPoints(
        samples: readonly MetricsSample[],
        definitions: readonly SeriesDefinition[],
    ): MetricsChartPoints {
        if (samples.length === 0) {
            return {
                series: definitions.map((definition) => ({
                    id: definition.id,
                    points: [],
                    currentValue: null,
                })),
                minValue: 0,
                maxValue: 0,
            }
        }

        const latestSample = samples[samples.length - 1]!
        const cutoff = latestSample.timestampMs - this.windowMs
        let maxValue = 0
        const series: MetricsSeriesPoints[] = definitions.map((definition) => {
            const points = samples.map((sample): Point2D | null => {
                const value = definition.getValue(sample)
                if (value === null) {
                    return null
                }
                maxValue = Math.max(maxValue, value)
                return {
                    x: clamp((sample.timestampMs - cutoff) / this.windowMs, 0, 1),
                    y: value,
                }
            })
            return {
                id: definition.id,
                points,
                currentValue: definition.getValue(latestSample),
            }
        })

        return {
            series,
            minValue: 0,
            maxValue: Math.max(maxValue, 1),
        }
    }

    private buildCompatibilityPoints(series: MetricsSeriesPoints | undefined): PointsData {
        if (series === undefined || series.points.length === 0) {
            return {
                points: [],
                minValue: 0,
                maxValue: 0,
                currentValue: 0,
            }
        }

        const points: Point2D[] = []
        let maxValue = 0
        for (const point of series.points) {
            if (point === null) {
                continue
            }
            points.push(point)
            maxValue = Math.max(maxValue, point.y)
        }
        return {
            points,
            minValue: 0,
            // The legacy chart layer divides by (max - min); a flat zero
            // series needs a non-zero range to avoid NaN.
            maxValue: maxValue > 0 ? maxValue : 1,
            currentValue: series.currentValue ?? 0,
        }
    }
}
