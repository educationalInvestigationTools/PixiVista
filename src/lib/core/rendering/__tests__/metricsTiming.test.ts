import { describe, expect, it } from 'vitest'
import {
    DEFAULT_REFRESH_RATE_EMA_ALPHA,
    frameTimeToRefreshRateFps,
    nextAverageRefreshRateFps,
} from '@/core/rendering/metricsTiming'

describe('frameTimeToRefreshRateFps', () => {
    it('converts a frame time into an instantaneous refresh rate', () => {
        expect(frameTimeToRefreshRateFps(16.6667)).toBeCloseTo(60, 3)
        expect(frameTimeToRefreshRateFps(10)).toBe(100)
    })

    it('returns zero for zero or negative frame times', () => {
        expect(frameTimeToRefreshRateFps(0)).toBe(0)
        expect(frameTimeToRefreshRateFps(-16)).toBe(0)
    })
})

describe('nextAverageRefreshRateFps', () => {
    it('seeds the average with the first valid sample', () => {
        expect(nextAverageRefreshRateFps(null, 60)).toBe(60)
    })

    it('applies the default EMA weight to later samples', () => {
        expect(DEFAULT_REFRESH_RATE_EMA_ALPHA).toBe(0.1)
        expect(nextAverageRefreshRateFps(60, 30)).toBeCloseTo(57)
        expect(nextAverageRefreshRateFps(60, 90)).toBeCloseTo(63)
    })

    it('supports a custom alpha', () => {
        expect(nextAverageRefreshRateFps(60, 30, 0.5)).toBeCloseTo(45)
    })

    it('does not update on zero, negative or non-finite samples', () => {
        expect(nextAverageRefreshRateFps(60, 0)).toBe(60)
        expect(nextAverageRefreshRateFps(60, -30)).toBe(60)
        expect(nextAverageRefreshRateFps(60, Number.NaN)).toBe(60)
        expect(nextAverageRefreshRateFps(60, Number.POSITIVE_INFINITY)).toBe(60)
    })

    it('leaves a null average null until a valid sample arrives', () => {
        expect(nextAverageRefreshRateFps(null, 0)).toBeNull()
        expect(nextAverageRefreshRateFps(null, Number.NaN)).toBeNull()
        expect(nextAverageRefreshRateFps(null, 59.94)).toBe(59.94)
    })

    it('re-seeds from a corrupted average', () => {
        expect(nextAverageRefreshRateFps(Number.NaN, 60)).toBe(60)
    })
})
