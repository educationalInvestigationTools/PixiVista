// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'vitest'
import { createApp, defineComponent, h, onMounted, ref } from 'vue'
import { useWheelForZoom } from '../useWheelForZoom'
import { WHEEL_ZOOM_SENSITIVITY } from '../viewPortZoom'

type ZoomCall = {
    factor: number
    anchorFraction: number
}

type WheelFixture = {
    container: HTMLElement
    target: HTMLDivElement
    calls: ZoomCall[]
    unmount: () => void
    destroy: () => void
}

type WheelFixtureOptions = {
    rectWidth?: number
}

const RECT_LEFT = 100
const RECT_TOP = 0
const RECT_WIDTH = 400
const RECT_HEIGHT = 300
const CENTRE_CLIENT_X = RECT_LEFT + RECT_WIDTH / 2
const CENTRE_ANCHOR_FRACTION = 0.5
const FACTOR_PRECISION = 1e-12

const fixtures: WheelFixture[] = []

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
})

function stubRect(element: HTMLElement, width = RECT_WIDTH) {
    element.getBoundingClientRect = () => ({
        x: RECT_LEFT,
        y: RECT_TOP,
        width,
        height: RECT_HEIGHT,
        top: RECT_TOP,
        right: RECT_LEFT + width,
        bottom: RECT_TOP + RECT_HEIGHT,
        left: RECT_LEFT,
        toJSON: () => ({}),
    })
}

function createFixture(options: WheelFixtureOptions = {}): WheelFixture {
    const calls: ZoomCall[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const targetRef = ref<HTMLDivElement | null>(null)
    let mounted = true

    const app = createApp(
        defineComponent({
            setup() {
                onMounted(() => {
                    useWheelForZoom(targetRef, (factor, anchorFraction) => {
                        calls.push({ factor, anchorFraction })
                    })
                })

                return () => h('div', { ref: targetRef, class: 'wheel-target' })
            },
        }),
    )
    app.mount(container)

    const target = container.querySelector<HTMLDivElement>('.wheel-target')
    assert.ok(target)
    stubRect(target, options.rectWidth)

    const fixture: WheelFixture = {
        container,
        target,
        calls,
        unmount: () => {
            if (!mounted) return
            mounted = false
            app.unmount()
        },
        destroy: () => {
            fixture.unmount()
            container.remove()
        },
    }
    fixtures.push(fixture)
    return fixture
}

function dispatchWheel(target: Element, init: WheelEventInit): WheelEvent {
    const event = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        ...init,
    })
    Object.defineProperty(event, 'ctrlKey', { value: init.ctrlKey ?? false })
    Object.defineProperty(event, 'metaKey', { value: init.metaKey ?? false })
    Object.defineProperty(event, 'clientX', { value: init.clientX ?? 0 })
    Object.defineProperty(event, 'clientY', { value: init.clientY ?? 0 })
    target.dispatchEvent(event)
    return event
}

describe('useWheelForZoom', () => {
    it('zooms on Ctrl+wheel with the expected factor and pointer anchor', () => {
        const { target, calls } = createFixture()

        const event = dispatchWheel(target, {
            ctrlKey: true,
            deltaY: -100,
            clientX: CENTRE_CLIENT_X,
        })

        assert.equal(event.defaultPrevented, true)
        assert.equal(calls.length, 1)
        assert.ok(
            Math.abs(calls[0]!.factor - Math.exp(100 * WHEEL_ZOOM_SENSITIVITY)) <= FACTOR_PRECISION,
        )
        assert.equal(calls[0]!.anchorFraction, CENTRE_ANCHOR_FRACTION)
    })

    it('zooms on Meta+wheel with the expected factor and pointer anchor', () => {
        const { target, calls } = createFixture()

        const event = dispatchWheel(target, {
            metaKey: true,
            deltaY: 100,
            clientX: RECT_LEFT + RECT_WIDTH * 0.25,
        })

        assert.equal(event.defaultPrevented, true)
        assert.equal(calls.length, 1)
        assert.ok(
            Math.abs(calls[0]!.factor - Math.exp(-100 * WHEEL_ZOOM_SENSITIVITY)) <=
                FACTOR_PRECISION,
        )
        assert.equal(calls[0]!.anchorFraction, 0.25)
        assert.ok(calls[0]!.factor < 1)
    })

    it('clamps the anchor fraction at the plot edges', () => {
        const { target, calls } = createFixture()

        dispatchWheel(target, {
            ctrlKey: true,
            deltaY: -100,
            clientX: RECT_LEFT - 50,
        })
        dispatchWheel(target, {
            ctrlKey: true,
            deltaY: -100,
            clientX: RECT_LEFT + RECT_WIDTH + 50,
        })

        assert.equal(calls.length, 2)
        assert.equal(calls[0]!.anchorFraction, 0)
        assert.equal(calls[1]!.anchorFraction, 1)
    })

    it('ignores a plain wheel without preventing the page scroll', () => {
        const { target, calls } = createFixture()

        const event = dispatchWheel(target, {
            deltaY: -100,
            clientX: CENTRE_CLIENT_X,
        })

        assert.equal(event.defaultPrevented, false)
        assert.equal(calls.length, 0)
    })

    it('ignores a zero delta from a modified wheel', () => {
        const { target, calls } = createFixture()

        const event = dispatchWheel(target, {
            ctrlKey: true,
            deltaY: 0,
            clientX: CENTRE_CLIENT_X,
        })

        assert.equal(event.defaultPrevented, false)
        assert.equal(calls.length, 0)
    })

    it('ignores a modified wheel on a zero-width container', () => {
        const { target, calls } = createFixture({ rectWidth: 0 })

        const event = dispatchWheel(target, {
            ctrlKey: true,
            deltaY: -100,
            clientX: CENTRE_CLIENT_X,
        })

        assert.equal(event.defaultPrevented, false)
        assert.equal(calls.length, 0)
    })

    it('does nothing when the container ref is null', () => {
        const nullContainerRef = ref<HTMLDivElement | null>(null)
        const calls: ZoomCall[] = []

        assert.doesNotThrow(() => {
            useWheelForZoom(nullContainerRef, (factor, anchorFraction) => {
                calls.push({ factor, anchorFraction })
            })
        })
        assert.deepEqual(calls, [])
    })

    it('stops zooming after the host unmounts', () => {
        const fixture = createFixture()

        fixture.unmount()
        const event = dispatchWheel(fixture.target, {
            ctrlKey: true,
            deltaY: -100,
            clientX: CENTRE_CLIENT_X,
        })

        assert.equal(event.defaultPrevented, false)
        assert.equal(fixture.calls.length, 0)
    })
})
