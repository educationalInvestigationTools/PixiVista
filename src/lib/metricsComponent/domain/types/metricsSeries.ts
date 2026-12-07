import type { Point2D } from '@/core/types/point2D'

/**
 * Stable ids for the metrics series. The data workstream and the rendering
 * workstream must use these ids to match points with their chart style.
 */
export const MetricsSeriesIds = {
    refreshRate: 'refreshRate',
    averageRefreshRate: 'averageRefreshRate',
    frameTime: 'frameTime',
    cpuRenderTime: 'cpuRenderTime',
    inputToSubmit: 'inputToSubmit',
} as const

/**
 * One series of a metrics chart. `x` is normalized to the rolling window and
 * `y` is the raw metric value. A `null` entry represents a gap in the series,
 * for example `inputToSubmitMs` when there has been no recent input.
 */
export type MetricsSeriesPoints = {
    id: string
    points: readonly (Point2D | null)[]
    currentValue: number | null
}

/**
 * All series belonging to one plot, sharing a single axis range.
 */
export type MetricsChartPoints = {
    series: readonly MetricsSeriesPoints[]
    minValue: number
    maxValue: number
}
