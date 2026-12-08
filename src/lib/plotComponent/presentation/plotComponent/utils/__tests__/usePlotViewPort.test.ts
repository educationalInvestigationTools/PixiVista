import assert from 'node:assert/strict'
import {
    ChangeViewPortCommand,
    ChangeViewPortCommandEventLabel,
} from '@/plotComponent/application/commands/changeViewPortCommand'
import type { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
    MAX_VIEW_PORT_LENGTH_SECONDS,
    MIN_VIEW_PORT_LENGTH_SECONDS,
    ZOOM_OUT_BUTTON_FACTOR,
} from '@/plotComponent/presentation/plotComponent/utils/viewPortZoom'
import { usePlotViewPort } from '@/plotComponent/presentation/plotComponent/utils/usePlotViewPort'
import { EventMediator } from '@/utils/eventMediator'
import { describe, it } from 'vitest'

const DURATION_SECONDS = 180
const SECONDS_PRECISION = 1e-12

function closeTo(actual: number, expected: number) {
    assert.ok(
        Math.abs(actual - expected) <= SECONDS_PRECISION,
        `Expected ${actual} to be within ${SECONDS_PRECISION} of ${expected}`,
    )
}

function createFixture() {
    const mediator = new EventMediator()
    const publishedViewPorts: ViewPort[] = []
    mediator.addHandler<ChangeViewPortCommand>(ChangeViewPortCommandEventLabel, async (command) => {
        publishedViewPorts.push(command.viewPort)
    })

    const controller = usePlotViewPort({
        durationSeconds: DURATION_SECONDS,
        getEventMediator: () => mediator,
    })

    return {
        controller,
        publishedViewPorts,
    }
}

function initialViewPort(): ViewPort {
    return {
        startSeconds: INITIAL_VIEW_PORT_START_SECONDS,
        lengthSeconds: INITIAL_VIEW_PORT_LENGTH_SECONDS,
    }
}

describe('usePlotViewPort', () => {
    it('starts at the initial window and publishes explicit syncs', async () => {
        const { controller, publishedViewPorts } = createFixture()

        assert.deepEqual(controller.viewPortRef.value, initialViewPort())
        assert.equal(controller.canZoomIn.value, true)
        assert.equal(controller.canZoomOut.value, true)
        assert.equal(controller.resetDisabled.value, true)

        await controller.syncViewPort()

        assert.deepEqual(publishedViewPorts, [initialViewPort()])
    })

    it('clamps updates to the signal duration and zoom limits', async () => {
        const { controller, publishedViewPorts } = createFixture()

        await controller.updateViewPort(DURATION_SECONDS * 2, MAX_VIEW_PORT_LENGTH_SECONDS * 2)

        assert.deepEqual(controller.viewPortRef.value, {
            startSeconds: DURATION_SECONDS - MAX_VIEW_PORT_LENGTH_SECONDS,
            lengthSeconds: MAX_VIEW_PORT_LENGTH_SECONDS,
        })
        assert.deepEqual(publishedViewPorts[0], controller.viewPortRef.value)
        assert.equal(controller.canZoomOut.value, false)

        await controller.updateViewPort(-10, MIN_VIEW_PORT_LENGTH_SECONDS / 2)

        assert.deepEqual(controller.viewPortRef.value, {
            startSeconds: INITIAL_VIEW_PORT_START_SECONDS,
            lengthSeconds: MIN_VIEW_PORT_LENGTH_SECONDS,
        })
        assert.equal(controller.canZoomIn.value, false)
    })

    it('zooms around the pointer anchor', async () => {
        const { controller } = createFixture()

        await controller.updateViewPort(50, 10)
        await controller.zoomAt(0.5, 0.5)

        assert.deepEqual(controller.viewPortRef.value, {
            startSeconds: 52.5,
            lengthSeconds: 5,
        })
    })

    it('zooms and pans by fractions for gesture handlers', async () => {
        const { controller } = createFixture()

        await controller.updateViewPort(50, 10)
        await controller.zoomByFactor(0.9)

        closeTo(controller.viewPortRef.value.startSeconds, 50)
        closeTo(controller.viewPortRef.value.lengthSeconds, 9)

        await controller.panByFraction(0.1)

        closeTo(controller.viewPortRef.value.startSeconds, 50.9)
        closeTo(controller.viewPortRef.value.lengthSeconds, 9)
    })

    it('applies slider updates and button zoom/reset actions', async () => {
        const { controller } = createFixture()

        await controller.updateViewPortFromSlider({
            currentPositionSeconds: 20,
            lengthSeconds: 4,
        })
        assert.deepEqual(controller.viewPortRef.value, {
            startSeconds: 20,
            lengthSeconds: 4,
        })

        controller.zoomOut()
        closeTo(controller.viewPortRef.value.lengthSeconds, 4 * ZOOM_OUT_BUTTON_FACTOR)
        assert.equal(controller.resetDisabled.value, false)

        controller.zoomIn()
        closeTo(controller.viewPortRef.value.lengthSeconds, 4)

        controller.resetViewPort()
        assert.deepEqual(controller.viewPortRef.value, initialViewPort())
        assert.equal(controller.resetDisabled.value, true)
    })
})
