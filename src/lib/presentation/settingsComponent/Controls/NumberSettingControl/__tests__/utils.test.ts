import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { clamp, computeStepSize, roundToPrecision, snapToStep } from '../utils'

describe('number setting utils', () => {
    it('clamps values to the boundaries', () => {
        assert.equal(clamp(-10, 0, 100), 0)
        assert.equal(clamp(42, 0, 100), 42)
        assert.equal(clamp(120, 0, 100), 100)
    })

    it('rounds away floating point noise', () => {
        assert.equal(roundToPrecision(0.1 + 0.2), 0.3)
        assert.equal(roundToPrecision(107.60000000000001), 107.6)
        assert.equal(roundToPrecision(1.2345678), 1.234568)
    })

    it('computes a 1%-of-range step', () => {
        assert.equal(computeStepSize(0, 100), 1)
        assert.equal(computeStepSize(60, 200), 1.4)
        assert.equal(computeStepSize(0, 1), 0.01)
        assert.equal(computeStepSize(5, 5), 0)
    })

    it('snaps to the step and clamps to the range', () => {
        assert.equal(snapToStep(107.7, 60, 200, 1.4), 107.6)
        assert.equal(snapToStep(-20, 0, 100, 1), 0)
        assert.equal(snapToStep(150, 0, 100, 1), 100)
        assert.equal(snapToStep(42, 5, 5, 0), 5)
    })
})
