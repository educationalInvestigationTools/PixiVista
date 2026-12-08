import type { Point2D } from '@/core/types/point2D'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'

export const DEFAULT_LINE_MONITOR_LINE_WIDTH = 2
export const DEFAULT_LINE_MONITOR_LINE_OPACITY = 1
export const LINE_MONITOR_ENDPOINT_RADIUS = 2.5

/**
 * A series mapped to the plot rectangle. `segments` never connect across a
 * gap or across two different series. `endpoint` is the latest non-null
 * point of the whole series, even when the series ends with a gap.
 */
export type MappedLineMonitorSeries = {
    id: string
    color: string
    lineWidth: number
    lineOpacity: number
    segments: readonly (readonly Point2D[])[]
    endpoint: Point2D | null
}

function isFinitePoint(point: Point2D | null): point is Point2D {
    return point !== null && Number.isFinite(point.x) && Number.isFinite(point.y)
}

function resolveLineWidth(lineWidth: number | undefined): number {
    if (lineWidth === undefined || !Number.isFinite(lineWidth) || lineWidth <= 0) {
        return DEFAULT_LINE_MONITOR_LINE_WIDTH
    }
    return lineWidth
}

function resolveLineOpacity(lineOpacity: number | undefined): number {
    if (lineOpacity === undefined || !Number.isFinite(lineOpacity)) {
        return DEFAULT_LINE_MONITOR_LINE_OPACITY
    }
    return Math.min(1, Math.max(0, lineOpacity))
}

/**
 * Maps a normalized point (0..1 on both axes) to the plot rectangle. The y
 * axis is inverted because canvas coordinates grow downwards.
 */
export function mapLineMonitorPoint(point: Point2D, width: number, height: number): Point2D {
    return {
        x: point.x * width,
        y: height - point.y * height,
    }
}

/**
 * Splits a series into contiguous segments, dropping null and non-finite
 * points. Split points act as hard breaks: the next finite point starts a
 * new segment and is never connected to the previous one.
 */
export function splitLineMonitorSegments(
    points: readonly (Point2D | null)[],
    width: number,
    height: number,
): Point2D[][] {
    const segments: Point2D[][] = []
    let currentSegment: Point2D[] = []

    for (const point of points) {
        if (!isFinitePoint(point)) {
            if (currentSegment.length > 0) {
                segments.push(currentSegment)
                currentSegment = []
            }
            continue
        }
        currentSegment.push(mapLineMonitorPoint(point, width, height))
    }

    if (currentSegment.length > 0) {
        segments.push(currentSegment)
    }
    return segments
}

export function buildMappedLineMonitorSeries(
    series: LineMonitorSeries,
    width: number,
    height: number,
): MappedLineMonitorSeries {
    const segments = splitLineMonitorSegments(series.points, width, height)
    const lastSegment = segments[segments.length - 1]
    const endpoint = lastSegment?.[lastSegment.length - 1] ?? null

    return {
        id: series.id,
        color: series.color,
        lineWidth: resolveLineWidth(series.lineWidth),
        lineOpacity: resolveLineOpacity(series.lineOpacity),
        segments,
        endpoint,
    }
}

export function buildMappedLineMonitorSeriesList(
    seriesList: readonly LineMonitorSeries[],
    width: number,
    height: number,
): MappedLineMonitorSeries[] {
    return seriesList.map((series) => buildMappedLineMonitorSeries(series, width, height))
}
