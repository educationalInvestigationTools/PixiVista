import { describe, expect, it } from 'vitest'
import type { Point2D } from '@/core/types/point2D'
import {
    buildMappedLineMonitorSeries,
    buildMappedLineMonitorSeriesList,
    DEFAULT_LINE_MONITOR_LINE_OPACITY,
    DEFAULT_LINE_MONITOR_LINE_WIDTH,
    mapLineMonitorPoint,
    splitLineMonitorSegments,
} from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorGeometry'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'

function series(overrides: Partial<LineMonitorSeries> = {}): LineMonitorSeries {
    return {
        id: 'series',
        color: '#123456',
        points: [],
        ...overrides,
    }
}

describe('mapLineMonitorPoint', () => {
    it('maps normalized coordinates to the plot rectangle and inverts y', () => {
        expect(mapLineMonitorPoint({ x: 0.25, y: 0.75 }, 200, 100)).toEqual({
            x: 50,
            y: 25,
        })
        expect(mapLineMonitorPoint({ x: 0, y: 1 }, 200, 100)).toEqual({
            x: 0,
            y: 0,
        })
        expect(mapLineMonitorPoint({ x: 1, y: 0 }, 200, 100)).toEqual({
            x: 200,
            y: 100,
        })
    })
})

describe('splitLineMonitorSegments', () => {
    it('keeps a contiguous run as a single segment', () => {
        const segments = splitLineMonitorSegments(
            [
                { x: 0, y: 0 },
                { x: 0.5, y: 0.5 },
                { x: 1, y: 1 },
            ],
            100,
            100,
        )

        expect(segments).toEqual([
            [
                { x: 0, y: 100 },
                { x: 50, y: 50 },
                { x: 100, y: 0 },
            ],
        ])
    })

    it('splits on null gaps and never connects across them', () => {
        const segments = splitLineMonitorSegments(
            [{ x: 0, y: 0 }, { x: 0.25, y: 0.25 }, null, { x: 0.75, y: 0.75 }, { x: 1, y: 1 }],
            100,
            100,
        )

        expect(segments).toHaveLength(2)
        expect(segments[0]).toEqual([
            { x: 0, y: 100 },
            { x: 25, y: 75 },
        ])
        expect(segments[1]).toEqual([
            { x: 75, y: 25 },
            { x: 100, y: 0 },
        ])
    })

    it('treats non-finite coordinates as gaps', () => {
        const segments = splitLineMonitorSegments(
            [
                { x: 0, y: 0 },
                { x: Number.NaN, y: 0.5 },
                { x: 0.5, y: 0.5 },
                { x: 0.75, y: Number.POSITIVE_INFINITY },
                { x: 1, y: 1 },
            ],
            100,
            100,
        )

        expect(segments).toHaveLength(3)
        expect(segments[0]).toEqual([{ x: 0, y: 100 }])
        expect(segments[1]).toEqual([{ x: 50, y: 50 }])
        expect(segments[2]).toEqual([{ x: 100, y: 0 }])
    })

    it('returns no segments for an empty or all-gap series', () => {
        expect(splitLineMonitorSegments([], 100, 100)).toEqual([])
        expect(splitLineMonitorSegments([null, null], 100, 100)).toEqual([])
    })

    it('keeps a single point as its own segment', () => {
        const segments = splitLineMonitorSegments([{ x: 0.5, y: 0.5 }], 100, 100)

        expect(segments).toEqual([[{ x: 50, y: 50 }]])
    })
})

describe('buildMappedLineMonitorSeries', () => {
    it('applies the documented line defaults', () => {
        const mapped = buildMappedLineMonitorSeries(series(), 100, 100)

        expect(mapped.lineWidth).toBe(DEFAULT_LINE_MONITOR_LINE_WIDTH)
        expect(mapped.lineOpacity).toBe(DEFAULT_LINE_MONITOR_LINE_OPACITY)
    })

    it('preserves explicit widths, opacity, color and id', () => {
        const mapped = buildMappedLineMonitorSeries(
            series({
                id: 'raw',
                color: '#34d399',
                lineWidth: 1.8,
                lineOpacity: 0.9,
                points: [{ x: 0, y: 0 }],
            }),
            100,
            100,
        )

        expect(mapped.id).toBe('raw')
        expect(mapped.color).toBe('#34d399')
        expect(mapped.lineWidth).toBe(1.8)
        expect(mapped.lineOpacity).toBe(0.9)
    })

    it('falls back to defaults for invalid widths and clamps opacity', () => {
        const mapped = buildMappedLineMonitorSeries(
            series({
                lineWidth: -3,
                lineOpacity: 4,
                points: [{ x: 0, y: 0 }],
            }),
            100,
            100,
        )

        expect(mapped.lineWidth).toBe(DEFAULT_LINE_MONITOR_LINE_WIDTH)
        expect(mapped.lineOpacity).toBe(1)
    })

    it('draws no endpoint for an empty series', () => {
        const mapped = buildMappedLineMonitorSeries(series(), 100, 100)

        expect(mapped.segments).toEqual([])
        expect(mapped.endpoint).toBeNull()
    })

    it('uses the latest non-null point as the endpoint, even after a gap', () => {
        const points: (Point2D | null)[] = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, null]
        const mapped = buildMappedLineMonitorSeries(series({ points }), 100, 100)

        expect(mapped.endpoint).toEqual({ x: 50, y: 50 })
    })

    it('keeps separate series in separate mapped entries', () => {
        const mapped = buildMappedLineMonitorSeriesList(
            [
                series({ id: 'a', points: [{ x: 0, y: 0 }] }),
                series({ id: 'b', points: [{ x: 1, y: 1 }] }),
            ],
            100,
            100,
        )

        expect(mapped).toHaveLength(2)
        expect(mapped[0]!.id).toBe('a')
        expect(mapped[0]!.segments).toEqual([[{ x: 0, y: 100 }]])
        expect(mapped[1]!.id).toBe('b')
        expect(mapped[1]!.segments).toEqual([[{ x: 100, y: 0 }]])
    })
})
