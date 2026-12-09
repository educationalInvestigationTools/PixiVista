import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    MAX_VIEW_PORT_LENGTH_SECONDS,
    MAX_WHEEL_ZOOM_FACTOR,
    MIN_VIEW_PORT_LENGTH_SECONDS,
    MIN_WHEEL_ZOOM_FACTOR,
    VIEW_PORT_TOLERANCE_SECONDS,
    WHEEL_DELTA_CLAMP_PIXELS,
    WHEEL_DELTA_MODE_LINE,
    WHEEL_DELTA_MODE_PAGE,
    WHEEL_DELTA_MODE_PIXEL,
    WHEEL_LINE_HEIGHT_PIXELS,
    WHEEL_ZOOM_SENSITIVITY,
    ZOOM_IN_BUTTON_FACTOR,
    ZOOM_OUT_BUTTON_FACTOR,
    canZoomIn,
    canZoomOut,
    clampAnchorFraction,
    clampViewPort,
    isInitialViewPort,
    normalizeWheelDelta,
    wheelZoomFactor,
    zoomViewPortAt,
    zoomViewPortAtCentre,
} from '../viewPortZoom'

const DURATION_SECONDS = 180
const UNSUPPORTED_WHEEL_DELTA_MODE = 3
const PAGE_HEIGHT_PIXELS = 400
const CENTRE_FRACTION = 0.5
const SECONDS_PRECISION = 1e-12

function viewPort(startSeconds: number, lengthSeconds: number) {
    return new ViewPort(startSeconds, lengthSeconds)
}

function closeTo(actual: number, expected: number, precision = SECONDS_PRECISION) {
    assert.ok(
        Math.abs(actual - expected) <= precision,
        `Expected ${actual} to be within ${precision} of ${expected}`,
    )
}

describe('clampAnchorFraction', () => {
    it('keeps fractions inside the plot and clamps them at the edges', () => {
        assert.equal(clampAnchorFraction(-0.5), 0)
        assert.equal(clampAnchorFraction(0.25), 0.25)
        assert.equal(clampAnchorFraction(1.5), 1)
    })
})

describe('normalizeWheelDelta', () => {
    it('leaves pixel deltas unchanged', () => {
        assert.equal(normalizeWheelDelta(10, WHEEL_DELTA_MODE_PIXEL, PAGE_HEIGHT_PIXELS), 10)
    })

    it('converts line deltas with the line height', () => {
        assert.equal(
            normalizeWheelDelta(2, WHEEL_DELTA_MODE_LINE, PAGE_HEIGHT_PIXELS),
            2 * WHEEL_LINE_HEIGHT_PIXELS,
        )
    })

    it('converts page deltas with the plot height', () => {
        assert.equal(
            normalizeWheelDelta(0.1, WHEEL_DELTA_MODE_PAGE, PAGE_HEIGHT_PIXELS),
            PAGE_HEIGHT_PIXELS * 0.1,
        )
    })

    it('clamps large deltas in both directions', () => {
        assert.equal(
            normalizeWheelDelta(500, WHEEL_DELTA_MODE_PIXEL, PAGE_HEIGHT_PIXELS),
            WHEEL_DELTA_CLAMP_PIXELS,
        )
        assert.equal(
            normalizeWheelDelta(-500, WHEEL_DELTA_MODE_PIXEL, PAGE_HEIGHT_PIXELS),
            -WHEEL_DELTA_CLAMP_PIXELS,
        )
    })

    it('clamps converted line and page deltas', () => {
        assert.equal(
            normalizeWheelDelta(100, WHEEL_DELTA_MODE_LINE, PAGE_HEIGHT_PIXELS),
            WHEEL_DELTA_CLAMP_PIXELS,
        )
        assert.equal(
            normalizeWheelDelta(-10, WHEEL_DELTA_MODE_PAGE, PAGE_HEIGHT_PIXELS),
            -WHEEL_DELTA_CLAMP_PIXELS,
        )
    })

    it('keeps a zero delta at zero', () => {
        assert.equal(normalizeWheelDelta(0, WHEEL_DELTA_MODE_PIXEL, PAGE_HEIGHT_PIXELS), 0)
    })

    it('rejects an unsupported delta mode', () => {
        assert.throws(
            () => normalizeWheelDelta(10, UNSUPPORTED_WHEEL_DELTA_MODE, PAGE_HEIGHT_PIXELS),
            /Unsupported wheel delta mode/,
        )
    })

    it('rejects a non-finite wheel delta', () => {
        assert.throws(
            () => normalizeWheelDelta(Number.NaN, WHEEL_DELTA_MODE_PIXEL, PAGE_HEIGHT_PIXELS),
            /Wheel delta must be finite/,
        )
        assert.throws(
            () =>
                normalizeWheelDelta(
                    Number.POSITIVE_INFINITY,
                    WHEEL_DELTA_MODE_PIXEL,
                    PAGE_HEIGHT_PIXELS,
                ),
            /Wheel delta must be finite/,
        )
    })

    it('rejects a non-finite page height', () => {
        assert.throws(
            () => normalizeWheelDelta(10, WHEEL_DELTA_MODE_PAGE, Number.NaN),
            /Page height must be finite/,
        )
        assert.throws(
            () => normalizeWheelDelta(10, WHEEL_DELTA_MODE_PAGE, Number.NEGATIVE_INFINITY),
            /Page height must be finite/,
        )
    })

    it('rejects a normalized delta that overflows to infinity', () => {
        assert.throws(
            () => normalizeWheelDelta(Number.MAX_VALUE, WHEEL_DELTA_MODE_PAGE, Number.MAX_VALUE),
            /Normalized wheel delta must be finite/,
        )
    })
})

describe('wheelZoomFactor', () => {
    it('ignores a zero delta', () => {
        assert.equal(wheelZoomFactor(0), null)
    })

    it('rejects a non-finite normalized delta', () => {
        assert.throws(() => wheelZoomFactor(Number.NaN), /Normalized wheel delta must be finite/)
        assert.throws(
            () => wheelZoomFactor(Number.POSITIVE_INFINITY),
            /Normalized wheel delta must be finite/,
        )
    })

    it('increases the window when the wheel moves up', () => {
        const factor = wheelZoomFactor(-100)

        assert.ok(factor !== null)
        closeTo(factor, Math.exp(100 * WHEEL_ZOOM_SENSITIVITY))
        assert.ok(factor > 1)
    })

    it('decreases the window when the wheel moves down', () => {
        const factor = wheelZoomFactor(100)

        assert.ok(factor !== null)
        closeTo(factor, Math.exp(-100 * WHEEL_ZOOM_SENSITIVITY))
        assert.ok(factor < 1)
    })

    it('clamps extreme factors to the allowed range', () => {
        assert.equal(wheelZoomFactor(-1000), MAX_WHEEL_ZOOM_FACTOR)
        assert.equal(wheelZoomFactor(1000), MIN_WHEEL_ZOOM_FACTOR)
    })
})

describe('clampViewPort', () => {
    it('clamps the length to the minimum', () => {
        const result = clampViewPort(viewPort(170, 0.1), DURATION_SECONDS)

        assert.deepEqual(result, viewPort(170, MIN_VIEW_PORT_LENGTH_SECONDS))
        assert.equal(result.lengthSeconds, 0.5)
    })

    it('clamps the length to the maximum', () => {
        const result = clampViewPort(viewPort(100, 100), DURATION_SECONDS)

        assert.deepEqual(result, viewPort(100, MAX_VIEW_PORT_LENGTH_SECONDS))
        assert.equal(result.lengthSeconds, 60)
    })

    it('clamps a negative start to zero', () => {
        const result = clampViewPort(viewPort(-5, 10), DURATION_SECONDS)

        assert.deepEqual(result, viewPort(0, 10))
    })

    it('clamps the start to the duration minus the length', () => {
        const result = clampViewPort(viewPort(175, 10), DURATION_SECONDS)

        assert.deepEqual(result, viewPort(170, 10))
    })

    it('clamps the start to zero when the duration is shorter than the length', () => {
        const result = clampViewPort(viewPort(5, 10), 0)

        assert.deepEqual(result, viewPort(0, 10))
    })
})

describe('zoomViewPortAt', () => {
    it('keeps the pointer time fixed when zooming in', () => {
        const result = zoomViewPortAt(viewPort(20, 10), 0.8, 0.25, DURATION_SECONDS)

        closeTo(result.startSeconds, 20.5)
        closeTo(result.lengthSeconds, 8)
    })

    it('keeps the pointer time fixed when zooming out', () => {
        const result = zoomViewPortAt(viewPort(20, 10), 1.25, 0.75, DURATION_SECONDS)

        closeTo(result.startSeconds, 18.125)
        closeTo(result.lengthSeconds, 12.5)
    })

    it('clamps the length to the minimum', () => {
        const result = zoomViewPortAt(viewPort(20, 10), 0.001, CENTRE_FRACTION, DURATION_SECONDS)

        assert.equal(result.lengthSeconds, MIN_VIEW_PORT_LENGTH_SECONDS)
        closeTo(result.startSeconds, 24.75)
    })

    it('clamps the length to the maximum', () => {
        const result = zoomViewPortAt(viewPort(90, 50), 100, 1, DURATION_SECONDS)

        assert.equal(result.lengthSeconds, MAX_VIEW_PORT_LENGTH_SECONDS)
        closeTo(result.startSeconds, 80)
    })

    it('clamps the start at the left edge', () => {
        const result = zoomViewPortAt(viewPort(0, 10), 1.25, CENTRE_FRACTION, DURATION_SECONDS)

        assert.equal(result.startSeconds, 0)
        assert.equal(result.lengthSeconds, 12.5)
    })

    it('clamps the start at the right edge', () => {
        const result = zoomViewPortAt(viewPort(90, 10), 1.25, CENTRE_FRACTION, 100)

        closeTo(result.startSeconds, 87.5)
        assert.equal(result.lengthSeconds, 12.5)
    })

    it('clamps the anchor fraction to the plot edges', () => {
        const rightEdge = zoomViewPortAt(viewPort(20, 10), 0.8, 2, DURATION_SECONDS)
        const leftEdge = zoomViewPortAt(viewPort(20, 10), 0.8, -1, DURATION_SECONDS)

        closeTo(rightEdge.startSeconds, 22)
        closeTo(leftEdge.startSeconds, 20)
    })
})

describe('zoomViewPortAtCentre', () => {
    it('keeps the centre time fixed when zooming out', () => {
        const result = zoomViewPortAtCentre(viewPort(20, 10), 1.25, DURATION_SECONDS)

        closeTo(result.startSeconds, 18.75)
        closeTo(result.lengthSeconds, 12.5)
    })

    it('keeps the centre time fixed when zooming in', () => {
        const result = zoomViewPortAtCentre(viewPort(20, 10), 0.8, DURATION_SECONDS)

        closeTo(result.startSeconds, 21)
        closeTo(result.lengthSeconds, 8)
    })

    it('clamps the start at the left edge', () => {
        const result = zoomViewPortAtCentre(viewPort(0, 10), 1.25, DURATION_SECONDS)

        assert.equal(result.startSeconds, 0)
        assert.equal(result.lengthSeconds, 12.5)
    })

    it('clamps the start at the right edge', () => {
        const result = zoomViewPortAtCentre(viewPort(90, 10), 1.25, 100)

        closeTo(result.startSeconds, 87.5)
        assert.equal(result.lengthSeconds, 12.5)
    })

    it('clamps the length to the minimum', () => {
        const result = zoomViewPortAtCentre(viewPort(20, 10), 0.001, DURATION_SECONDS)

        assert.equal(result.lengthSeconds, MIN_VIEW_PORT_LENGTH_SECONDS)
        closeTo(result.startSeconds, 24.75)
    })
})

describe('isInitialViewPort', () => {
    it('accepts the exact initial view', () => {
        assert.equal(isInitialViewPort(viewPort(0, 10)), true)
    })

    it('accepts differences within the tolerance', () => {
        const tolerance = VIEW_PORT_TOLERANCE_SECONDS / 2

        assert.equal(isInitialViewPort(viewPort(tolerance, 10 - tolerance)), true)
        assert.equal(isInitialViewPort(viewPort(-tolerance, 10 + tolerance)), true)
    })

    it('rejects start and length differences beyond the tolerance', () => {
        assert.equal(isInitialViewPort(viewPort(2 * VIEW_PORT_TOLERANCE_SECONDS, 10)), false)
        assert.equal(isInitialViewPort(viewPort(0, 10 + 2 * VIEW_PORT_TOLERANCE_SECONDS)), false)
    })
})

describe('zoom button predicates', () => {
    it('disables zoom in at the minimum length', () => {
        assert.equal(canZoomIn(0.5), false)
        assert.equal(canZoomIn(MIN_VIEW_PORT_LENGTH_SECONDS), false)
        assert.equal(
            canZoomIn(MIN_VIEW_PORT_LENGTH_SECONDS + VIEW_PORT_TOLERANCE_SECONDS / 2),
            false,
        )
        assert.equal(
            canZoomIn(MIN_VIEW_PORT_LENGTH_SECONDS + 2 * VIEW_PORT_TOLERANCE_SECONDS),
            true,
        )
    })

    it('disables zoom out at the maximum length', () => {
        assert.equal(canZoomOut(60), false)
        assert.equal(canZoomOut(MAX_VIEW_PORT_LENGTH_SECONDS), false)
        assert.equal(
            canZoomOut(MAX_VIEW_PORT_LENGTH_SECONDS - VIEW_PORT_TOLERANCE_SECONDS / 2),
            false,
        )
        assert.equal(
            canZoomOut(MAX_VIEW_PORT_LENGTH_SECONDS - 2 * VIEW_PORT_TOLERANCE_SECONDS),
            true,
        )
    })

    it('allows both directions away from the bounds', () => {
        assert.equal(canZoomIn(MIN_VIEW_PORT_LENGTH_SECONDS + 1), true)
        assert.equal(canZoomOut(MAX_VIEW_PORT_LENGTH_SECONDS - 1), true)
    })
})

describe('button zoom factors', () => {
    it('moves one button step in each direction', () => {
        assert.equal(ZOOM_OUT_BUTTON_FACTOR, 1.25)
        closeTo(ZOOM_IN_BUTTON_FACTOR, 0.8)
        closeTo(ZOOM_OUT_BUTTON_FACTOR * ZOOM_IN_BUTTON_FACTOR, 1)
    })
})
