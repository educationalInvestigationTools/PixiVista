export const METRICS_LEGEND_GAP_TEXT = '—'

/**
 * Formats a series value for the legend. A missing current value (a gap or a
 * series without samples) is rendered as an em dash.
 */
export function formatSeriesValue(value: number | null | undefined, precision = 1): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
        return METRICS_LEGEND_GAP_TEXT
    }
    const digits = Number.isFinite(precision) ? Math.min(20, Math.max(0, Math.trunc(precision))) : 1
    return value.toFixed(digits)
}
