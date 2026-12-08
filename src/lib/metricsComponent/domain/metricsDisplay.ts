export const DEFAULT_METRICS_DISPLAY_INTERVAL_MS = 1000
export const MIN_METRICS_DISPLAY_INTERVAL_MS = 250

/**
 * Normalizes the cadence used to show metrics in the UI.
 *
 * The data pipeline keeps sampling every frame; this interval only controls
 * how often the header and charts are repainted. A minimum keeps accidental
 * zero/negative values from turning the display back into a busy loop.
 */
export function normalizeMetricsDisplayIntervalMs(value?: number): number {
    if (value === undefined || !Number.isFinite(value)) {
        return DEFAULT_METRICS_DISPLAY_INTERVAL_MS
    }
    return Math.max(MIN_METRICS_DISPLAY_INTERVAL_MS, Math.round(value))
}
