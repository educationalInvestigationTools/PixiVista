import type { Point2D } from '@/core/types/point2D'

/**
 * One polyline drawn by the line monitor. `points` are normalized to the
 * plot area on both axes; `null` entries break the line into separate
 * segments. A missing width/opacity falls back to the line monitor defaults.
 */
export type LineMonitorSeries = {
    id: string
    color: string
    points: readonly (Point2D | null)[]
    lineWidth?: number
    lineOpacity?: number
}
