// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h } from 'vue'
import { afterEach, beforeEach, describe, it, vi } from 'vitest'
import TouchableButton from '../touchableButton/TouchableButton.vue'

type Fixture = {
    readonly button: HTMLButtonElement
    readonly emissions: number[]
    destroy: () => void
}

type PointerEventOverrides = {
    pointerId?: number
    isPrimary?: boolean
    button?: number
    buttons?: number
    clientX?: number
    clientY?: number
    pointerType?: string
}

const fixtures: Fixture[] = []

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
    document.body.style.userSelect = ''
    document.body.style.removeProperty('-webkit-user-select')
    vi.useRealTimers()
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

function clickEvent(detail: number): MouseEvent {
    return new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail })
}

function pointerClickEvent(pointerType: string, detail: number): PointerEvent {
    return new PointerEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail,
        pointerType,
    })
}

function mountButton(isPositive: boolean): Fixture {
    const emissions: number[] = []
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () =>
            h(TouchableButton, {
                isPositive,
                onButtonPressed: (value: number) => emissions.push(value),
            }),
    })
    app.mount(container)

    const button = container.querySelector<HTMLButtonElement>('button')
    assert.ok(button)

    let mounted = true

    const fixture: Fixture = {
        button,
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

describe('TouchableButton', () => {
    it('emits one step for a tap and ignores the synthesized click', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        assert.deepEqual(button.emissions, [1])
        assert.equal(document.activeElement, button.button)
        assert.equal(button.button.hasPointerCapture(1), true)

        window.dispatchEvent(pointerEvent('pointerup'))
        button.button.dispatchEvent(pointerClickEvent('touch', 0))
        button.button.dispatchEvent(clickEvent(1))

        assert.deepEqual(button.emissions, [1])
        assert.equal(button.button.hasPointerCapture(1), false)
    })

    it('uses its own direction for pointer taps', () => {
        const positive = mountButton(true)
        const negative = mountButton(false)

        positive.button.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))
        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1 }))
        negative.button.dispatchEvent(pointerEvent('pointerdown', { pointerId: 2 }))
        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 2 }))

        assert.deepEqual(positive.emissions, [1])
        assert.deepEqual(negative.emissions, [-1])
    })

    it('uses its own direction for keyboard and assistive clicks', () => {
        const positive = mountButton(true)
        const negative = mountButton(false)

        positive.button.dispatchEvent(pointerClickEvent('', 0))
        negative.button.dispatchEvent(clickEvent(0))

        assert.deepEqual(positive.emissions, [1])
        assert.deepEqual(negative.emissions, [-1])
    })

    it('labels the buttons with their direction', () => {
        const positive = mountButton(true)
        const negative = mountButton(false)

        assert.equal(positive.button.getAttribute('aria-label'), 'Increase value')
        assert.equal(negative.button.getAttribute('aria-label'), 'Decrease value')
    })

    it('repeats after the hold delay and interval, then stops on pointerup', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        assert.deepEqual(button.emissions, [1])

        vi.advanceTimersByTime(299)
        assert.deepEqual(button.emissions, [1])

        vi.advanceTimersByTime(1)
        assert.deepEqual(button.emissions, [1])

        vi.advanceTimersByTime(60)
        assert.deepEqual(button.emissions, [1, 1])

        vi.advanceTimersByTime(120)
        assert.deepEqual(button.emissions, [1, 1, 1, 1])

        window.dispatchEvent(pointerEvent('pointerup'))
        vi.advanceTimersByTime(1000)
        assert.deepEqual(button.emissions, [1, 1, 1, 1])
    })

    it('repeats in the negative direction while held', () => {
        const button = mountButton(false)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(360)

        assert.deepEqual(button.emissions, [-1, -1])
    })

    it('keeps repeating when the pointer leaves the button or drifts', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)

        button.button.dispatchEvent(pointerEvent('pointerleave'))
        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 500, clientY: 500 }))
        vi.advanceTimersByTime(60)

        assert.deepEqual(button.emissions, [1, 1])
    })

    it('stops repeating on pointercancel', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        window.dispatchEvent(pointerEvent('pointercancel'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(button.emissions, [1])
    })

    it('stops repeating when pointer capture is lost', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        button.button.dispatchEvent(pointerEvent('lostpointercapture'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(button.emissions, [1])
    })

    it('stops repeating when the window loses focus', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        window.dispatchEvent(new Event('blur'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(button.emissions, [1])
    })

    it('cleans up its timers on unmount', () => {
        const button = mountButton(true)

        button.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        button.destroy()
        vi.advanceTimersByTime(1000)

        assert.deepEqual(button.emissions, [1])
    })

    it('prevents the context menu', () => {
        const button = mountButton(true)

        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
        assert.equal(button.button.dispatchEvent(event), false)
    })
})
