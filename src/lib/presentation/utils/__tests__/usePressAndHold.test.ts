// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, it, vi } from 'vitest'
import {
    DEFAULT_PRESS_AND_HOLD_DELAY_MS,
    DEFAULT_PRESS_AND_HOLD_INTERVAL_MS,
    usePressAndHold,
} from '../usePressAndHold'

type Fixture = {
    readonly button: HTMLButtonElement
    readonly calls: number[]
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

function mountPressAndHold(delayMs?: number, intervalMs?: number): Fixture {
    const calls: number[] = []
    let targetRef: ReturnType<typeof usePressAndHold>['targetRef'] | null = null
    let handlePointerDown: ReturnType<typeof usePressAndHold>['handlePointerDown'] | null = null
    const container = document.createElement('div')
    document.body.append(container)

    const TestComponent = defineComponent({
        setup() {
            const pressAndHold = usePressAndHold({
                onPress: () => calls.push(1),
                delayMs,
                intervalMs,
            })
            targetRef = pressAndHold.targetRef
            handlePointerDown = pressAndHold.handlePointerDown

            return () =>
                h('button', {
                    ref: pressAndHold.targetRef,
                    onPointerdown: pressAndHold.handlePointerDown,
                })
        },
    })

    const app = createApp(TestComponent)
    app.mount(container)

    const button = container.querySelector<HTMLButtonElement>('button')
    assert.ok(button)
    assert.ok(targetRef)
    assert.ok(handlePointerDown)

    let mounted = true

    const fixture: Fixture = {
        button,
        calls,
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

describe('usePressAndHold', () => {
    it('exposes the documented defaults', () => {
        assert.equal(DEFAULT_PRESS_AND_HOLD_DELAY_MS, 300)
        assert.equal(DEFAULT_PRESS_AND_HOLD_INTERVAL_MS, 60)
    })

    it('presses immediately, focuses the target, and repeats on the default cadence', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        assert.deepEqual(fixture.calls, [1])
        assert.equal(document.activeElement, fixture.button)
        assert.equal(fixture.button.hasPointerCapture(1), true)

        vi.advanceTimersByTime(299)
        assert.deepEqual(fixture.calls, [1])
        vi.advanceTimersByTime(1)
        assert.deepEqual(fixture.calls, [1])
        vi.advanceTimersByTime(60)
        assert.deepEqual(fixture.calls, [1, 1])
        vi.advanceTimersByTime(120)
        assert.deepEqual(fixture.calls, [1, 1, 1, 1])

        window.dispatchEvent(pointerEvent('pointerup'))
        vi.advanceTimersByTime(1000)
        assert.deepEqual(fixture.calls, [1, 1, 1, 1])
        assert.equal(fixture.button.hasPointerCapture(1), false)
    })

    it('honours custom delay and interval values', () => {
        const fixture = mountPressAndHold(100, 25)

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(99)
        assert.deepEqual(fixture.calls, [1])
        vi.advanceTimersByTime(1)
        assert.deepEqual(fixture.calls, [1])
        vi.advanceTimersByTime(25)
        assert.deepEqual(fixture.calls, [1, 1])
        vi.advanceTimersByTime(50)
        assert.deepEqual(fixture.calls, [1, 1, 1, 1])
    })

    it('keeps repeating when the pointer leaves or drifts', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        fixture.button.dispatchEvent(pointerEvent('pointerleave'))
        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 500, clientY: 500 }))
        vi.advanceTimersByTime(60)

        assert.deepEqual(fixture.calls, [1, 1])
    })

    it('stops on pointercancel', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        window.dispatchEvent(pointerEvent('pointercancel'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(fixture.calls, [1])
    })

    it('stops when pointer capture is lost', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        fixture.button.dispatchEvent(pointerEvent('lostpointercapture'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(fixture.calls, [1])
    })

    it('stops when the window loses focus', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        window.dispatchEvent(new Event('blur'))
        vi.advanceTimersByTime(300)

        assert.deepEqual(fixture.calls, [1])
    })

    it('cleans up its timers on unmount', () => {
        const fixture = mountPressAndHold()

        fixture.button.dispatchEvent(pointerEvent('pointerdown'))
        vi.advanceTimersByTime(300)
        fixture.destroy()
        vi.advanceTimersByTime(1000)

        assert.deepEqual(fixture.calls, [1])
    })
})
