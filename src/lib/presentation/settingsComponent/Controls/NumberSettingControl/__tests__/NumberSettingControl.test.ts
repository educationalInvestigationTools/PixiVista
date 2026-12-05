// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, nextTick, reactive } from 'vue'
import { afterEach, describe, it } from 'vitest'
import NumberSettingControl from '../NumberSettingControl.vue'

const SLIDER_WIDTH = 200
const SLIDER_HEIGHT = 28

type ControlProps = {
    label: string
    value: number
    min: number
    max: number
    format?: (value: number) => string
}

type Fixture = {
    readonly slider: HTMLElement
    readonly props: ControlProps
    readonly emissions: number[]
    destroy: () => void
}

type MountOverrides = Partial<ControlProps>

type PointerEventOverrides = {
    pointerId?: number
    isPrimary?: boolean
    button?: number
    buttons?: number
    clientX?: number
    pointerType?: string
}

const fixtures: Fixture[] = []

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
    document.body.style.userSelect = ''
    document.body.style.removeProperty('-webkit-user-select')
})

function pointerEvent(type: string, overrides: PointerEventOverrides = {}): PointerEvent {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        buttons: 1,
        clientX: 0,
        pointerType: 'mouse',
        ...overrides,
    })
}

function keydown(target: HTMLElement, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
}

function mountControl(overrides: MountOverrides = {}): Fixture {
    const props = reactive<ControlProps>({
        label: 'Brightness',
        value: 25,
        min: 0,
        max: 100,
        ...overrides,
    })
    const emissions: number[] = []
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () =>
            h(NumberSettingControl, {
                ...props,
                'onUpdate:value': (value: number) => {
                    emissions.push(value)
                    props.value = value
                },
            }),
    })
    app.mount(container)

    const slider = container.querySelector<HTMLElement>('.number-control__slider')
    assert.ok(slider)

    slider.getBoundingClientRect = () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: SLIDER_WIDTH,
        bottom: SLIDER_HEIGHT,
        width: SLIDER_WIDTH,
        height: SLIDER_HEIGHT,
        toJSON: () => ({}),
    })

    let mounted = true

    const fixture: Fixture = {
        slider,
        props,
        emissions,
        destroy() {
            if (mounted) {
                mounted = false
                app.unmount()
            }
            container.remove()
        },
    }

    fixtures.push(fixture)
    return fixture
}

describe('NumberSettingControl slider surface', () => {
    it('renders a custom focusable slider with ARIA and the existing fill', () => {
        const control = mountControl({ value: 25, format: (value) => `${value.toFixed(1)} units` })

        assert.equal(control.slider.querySelector('input'), null)
        assert.equal(control.slider.getAttribute('role'), 'slider')
        assert.equal(control.slider.tabIndex, 0)
        assert.equal(control.slider.getAttribute('aria-label'), 'Brightness')
        assert.equal(control.slider.getAttribute('aria-valuemin'), '0')
        assert.equal(control.slider.getAttribute('aria-valuemax'), '100')
        assert.equal(control.slider.getAttribute('aria-valuenow'), '25')
        assert.equal(control.slider.getAttribute('aria-valuetext'), '25.0 units')
        assert.equal(control.slider.textContent?.trim(), '25.0 units')
        assert.match(control.slider.getAttribute('style') ?? '', /--fill-percent:\s*25%/)
    })

    it('focuses the slider on a press without changing the value', () => {
        const control = mountControl({ value: 40 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        assert.equal(document.activeElement, control.slider)
        assert.equal(control.slider.hasPointerCapture(1), true)

        window.dispatchEvent(pointerEvent('pointerup', { clientX: 100 }))
        assert.deepEqual(control.emissions, [])
        assert.equal(control.slider.hasPointerCapture(1), false)
    })

    it('ignores pointer jitter below the horizontal activation threshold', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 104 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 107 }))
        window.dispatchEvent(pointerEvent('pointerup', { clientX: 107 }))

        assert.deepEqual(control.emissions, [])
    })

    it('starts adjusting from the press anchor once the drag crosses the threshold', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 10 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 18 }))

        assert.deepEqual(control.emissions, [54])
    })

    it('tracks the pointer while dragging, clamps, and stops after release', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 110 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 200 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 200 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 400 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: -50 }))
        window.dispatchEvent(pointerEvent('pointerup', { clientX: -50 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 150 }))

        assert.deepEqual(control.emissions, [55, 100, 0])
    })

    it('snaps drags to fractional 1%-of-range steps', async () => {
        const control = mountControl({ value: 100, min: 60, max: 200 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 0 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 11 }))
        await nextTick()

        assert.deepEqual(control.emissions, [107.6])
        assert.equal(control.slider.getAttribute('aria-valuenow'), '107.6')
        assert.equal(control.slider.getAttribute('aria-valuetext'), '107.60')
    })

    it('keeps tracking outside the control while the pointer is captured', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 600 }))

        assert.deepEqual(control.emissions, [100])
        assert.equal(control.slider.hasPointerCapture(1), true)
    })

    it('ends the drag on pointercancel', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { pointerId: 3, clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { pointerId: 3, clientX: 120 }))
        window.dispatchEvent(pointerEvent('pointercancel', { pointerId: 3, clientX: 120 }))
        window.dispatchEvent(pointerEvent('pointermove', { pointerId: 3, clientX: 180 }))

        assert.deepEqual(control.emissions, [60])
        assert.equal(control.slider.hasPointerCapture(3), false)
    })

    it('ends the drag when pointer capture is lost', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { pointerId: 4, clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { pointerId: 4, clientX: 120 }))
        control.slider.dispatchEvent(pointerEvent('lostpointercapture', { pointerId: 4 }))
        window.dispatchEvent(pointerEvent('pointermove', { pointerId: 4, clientX: 180 }))

        assert.deepEqual(control.emissions, [60])
    })

    it('ends the drag when the window loses focus', () => {
        const control = mountControl({ value: 50 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 120 }))
        window.dispatchEvent(new Event('blur'))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 180 }))

        assert.deepEqual(control.emissions, [60])
    })

    it('supports keyboard stepping with 1%-of-range steps', () => {
        const control = mountControl({ value: 50, min: 0, max: 200 })

        assert.equal(keydown(control.slider, 'ArrowRight').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'ArrowUp').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'ArrowLeft').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'ArrowDown').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'PageUp').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'PageDown').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'Home').defaultPrevented, true)
        assert.equal(keydown(control.slider, 'End').defaultPrevented, true)

        assert.deepEqual(control.emissions, [52, 54, 52, 50, 70, 50, 0, 200])
    })

    it('ignores unhandled keys', () => {
        const control = mountControl({ value: 50 })

        assert.equal(keydown(control.slider, 'a').defaultPrevented, false)
        assert.deepEqual(control.emissions, [])
    })

    it('re-bases on an external value change', async () => {
        const control = mountControl({ value: 50 })

        control.props.value = 80
        await nextTick()
        keydown(control.slider, 'ArrowRight')
        await nextTick()

        assert.equal(control.slider.getAttribute('aria-valuenow'), '81')
        assert.equal(control.slider.getAttribute('aria-valuetext'), '81.00')
        assert.deepEqual(control.emissions, [81])
    })

    it('ignores drags when the slider has no width', () => {
        const control = mountControl({ value: 50 })

        control.slider.getBoundingClientRect = () => ({
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            right: 0,
            bottom: SLIDER_HEIGHT,
            width: 0,
            height: SLIDER_HEIGHT,
            toJSON: () => ({}),
        })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 180 }))
        window.dispatchEvent(pointerEvent('pointerup', { clientX: 180 }))

        assert.deepEqual(control.emissions, [])
    })

    it('wires the +/- buttons to one step in their own direction', () => {
        const control = mountControl({ value: 50 })
        const buttons = document.querySelectorAll<HTMLButtonElement>('.number-control__button')
        assert.equal(buttons.length, 2)

        const negative = buttons[0]
        const positive = buttons[1]
        assert.ok(negative)
        assert.ok(positive)

        negative.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))
        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1 }))
        positive.dispatchEvent(pointerEvent('pointerdown', { pointerId: 2 }))
        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 2 }))

        assert.deepEqual(control.emissions, [49, 50])
    })

    it('works when min equals max', () => {
        const control = mountControl({ value: 5, min: 5, max: 5 })

        control.slider.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 180 }))
        window.dispatchEvent(pointerEvent('pointerup', { clientX: 180 }))

        keydown(control.slider, 'ArrowRight')
        keydown(control.slider, 'PageDown')
        keydown(control.slider, 'Home')
        keydown(control.slider, 'End')

        assert.deepEqual(control.emissions, [])
        assert.equal(control.slider.getAttribute('aria-valuemin'), '5')
        assert.equal(control.slider.getAttribute('aria-valuemax'), '5')
        assert.equal(control.slider.getAttribute('aria-valuenow'), '5')
    })
})
