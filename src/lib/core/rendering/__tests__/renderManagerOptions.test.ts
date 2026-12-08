import { describe, expect, it } from 'vitest'
import { normalizeMaxFps } from '@/core/rendering/renderManagerOptions'

describe('normalizeMaxFps', () => {
    it('leaves an omitted cap untouched', () => {
        expect(normalizeMaxFps()).toBeUndefined()
    })

    it('accepts zero as the no-cap value and a positive cap', () => {
        expect(normalizeMaxFps(0)).toBe(0)
        expect(normalizeMaxFps(2)).toBe(2)
    })

    it('rejects negative and non-finite values', () => {
        expect(() => normalizeMaxFps(-1)).toThrow(RangeError)
        expect(() => normalizeMaxFps(Number.NaN)).toThrow(RangeError)
        expect(() => normalizeMaxFps(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    })
})
