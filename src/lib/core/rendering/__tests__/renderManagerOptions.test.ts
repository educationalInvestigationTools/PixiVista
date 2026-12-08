import { describe, expect, it } from 'vitest'
import { normalizeMaxFps } from '@/core/rendering/renderManagerOptions'

describe('normalizeMaxFps', () => {
    it('leaves an omitted cap untouched', () => {
        expect(normalizeMaxFps()).toBeUndefined()
    })

    it('accepts a positive cap', () => {
        expect(normalizeMaxFps(2)).toBe(2)
        expect(normalizeMaxFps(4.5)).toBe(4.5)
    })

    it('rejects zero, negative, and non-finite values', () => {
        expect(() => normalizeMaxFps(0)).toThrow(RangeError)
        expect(() => normalizeMaxFps(-1)).toThrow(RangeError)
        expect(() => normalizeMaxFps(Number.NaN)).toThrow(RangeError)
        expect(() => normalizeMaxFps(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    })
})
