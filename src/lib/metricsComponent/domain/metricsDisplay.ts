// Readout cadence: header text and legend values. Slower values stay readable.
export const DEFAULT_METRICS_DISPLAY_INTERVAL_MS = 1000
export const MIN_METRICS_DISPLAY_INTERVAL_MS = 250
export const MAX_METRICS_DISPLAY_INTERVAL_MS = 60_000

// Chart cadence: how often the rolling lines are recomputed. Faster values
// make the window scroll smoothly instead of stepping.
export const DEFAULT_METRICS_CHART_INTERVAL_MS = 33
export const MIN_METRICS_CHART_INTERVAL_MS = 16
export const MAX_METRICS_CHART_INTERVAL_MS = 1000

// Latency floor for the canvas renderer, not a target frame rate.
export const MIN_METRICS_CANVAS_FPS = 2

export class MetricsDisplayIntervalError extends RangeError {
    constructor(message: string) {
        super(message)
        this.name = 'MetricsDisplayIntervalError'
    }
}

export class MetricsChartIntervalError extends RangeError {
    constructor(message: string) {
        super(message)
        this.name = 'MetricsChartIntervalError'
    }
}

export function normalizeMetricsDisplayIntervalMs(value?: number): number {
    if (value === undefined) {
        return DEFAULT_METRICS_DISPLAY_INTERVAL_MS
    }
    if (!Number.isFinite(value) || value <= 0) {
        throw new MetricsDisplayIntervalError(`Invalid metrics display interval: ${value}`)
    }
    const rounded = Math.round(value)
    if (rounded < MIN_METRICS_DISPLAY_INTERVAL_MS || rounded > MAX_METRICS_DISPLAY_INTERVAL_MS) {
        throw new MetricsDisplayIntervalError(`Metrics display interval out of range: ${value}`)
    }
    return rounded
}

export function normalizeMetricsChartIntervalMs(value?: number): number {
    if (value === undefined) {
        return DEFAULT_METRICS_CHART_INTERVAL_MS
    }
    if (!Number.isFinite(value) || value <= 0) {
        throw new MetricsChartIntervalError(`Invalid metrics chart interval: ${value}`)
    }
    const rounded = Math.round(value)
    if (rounded < MIN_METRICS_CHART_INTERVAL_MS || rounded > MAX_METRICS_CHART_INTERVAL_MS) {
        throw new MetricsChartIntervalError(`Metrics chart interval out of range: ${value}`)
    }
    return rounded
}

export function metricsCanvasMaxFps(chartIntervalMs: number): number {
    if (!Number.isFinite(chartIntervalMs) || chartIntervalMs <= 0) {
        throw new MetricsChartIntervalError(`Invalid metrics chart interval: ${chartIntervalMs}`)
    }
    return Math.max(MIN_METRICS_CANVAS_FPS, Math.ceil(1000 / chartIntervalMs))
}
