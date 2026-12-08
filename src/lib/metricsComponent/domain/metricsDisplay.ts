export const DEFAULT_METRICS_DISPLAY_INTERVAL_MS = 1000
export const MIN_METRICS_DISPLAY_INTERVAL_MS = 250
export const MAX_METRICS_DISPLAY_INTERVAL_MS = 60_000
// Latency floor for the canvas renderer, not a target frame rate.
export const MIN_METRICS_CANVAS_FPS = 2

export class MetricsDisplayIntervalError extends RangeError {
    constructor(message: string) {
        super(message)
        this.name = 'MetricsDisplayIntervalError'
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

export function metricsCanvasMaxFps(displayIntervalMs: number): number {
    if (!Number.isFinite(displayIntervalMs) || displayIntervalMs <= 0) {
        throw new MetricsDisplayIntervalError(
            `Invalid metrics display interval: ${displayIntervalMs}`,
        )
    }
    return Math.max(MIN_METRICS_CANVAS_FPS, Math.ceil(1000 / displayIntervalMs))
}
