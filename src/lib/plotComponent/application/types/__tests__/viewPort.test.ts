import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { cloneViewPort, ViewPort } from '../viewPort.ts'

describe('cloneViewPort', () => {
    it('copies both fields without sharing the instance', () => {
        const original = new ViewPort(3, 7)
        const clone = cloneViewPort(original)

        assert.notEqual(clone, original)
        assert.equal(clone.startSeconds, 3)
        assert.equal(clone.lengthSeconds, 7)
    })
})

describe('ViewPort.equal', () => {
    it('rejects a start change from 0 to 10 at length 10 in either order', () => {
        const initial = new ViewPort(0, 10)
        const shifted = new ViewPort(10, 10)

        assert.equal(ViewPort.equal(initial, shifted), false)
        assert.equal(ViewPort.equal(shifted, initial), false)
    })

    it('accepts identical values when the start differs from the length', () => {
        assert.equal(ViewPort.equal(new ViewPort(2, 10), new ViewPort(2, 10)), true)
    })

    it('rejects a length-only change', () => {
        assert.equal(ViewPort.equal(new ViewPort(10, 10), new ViewPort(10, 11)), false)
    })

    it('accepts differences strictly within the tolerance in both fields', () => {
        assert.equal(ViewPort.equal(new ViewPort(0, 0), new ViewPort(5e-11, 7.5e-11)), true)
    })

    it('accepts differences exactly at the tolerance in both fields', () => {
        assert.equal(ViewPort.equal(new ViewPort(0, 0), new ViewPort(1e-10, 1e-10)), true)
    })

    it('rejects a start difference just beyond the tolerance', () => {
        assert.equal(ViewPort.equal(new ViewPort(0, 0), new ViewPort(1.000001e-10, 0)), false)
    })

    it('rejects a length difference just beyond the tolerance', () => {
        assert.equal(ViewPort.equal(new ViewPort(0, 0), new ViewPort(0, 1.000001e-10)), false)
    })
})
