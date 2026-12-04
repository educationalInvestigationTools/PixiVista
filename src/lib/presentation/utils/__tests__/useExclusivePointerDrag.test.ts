// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'vitest'
import { createApp, defineComponent, h, ref } from 'vue'
import {
    useExclusivePointerDrag,
    type ExclusivePointerDrag,
} from '../useExclusivePointerDrag'

type DragCalls = {
    readonly start: number[]
    readonly move: number[]
    end: number
}

type SiblingCalls = {
    readonly pointerdown: PointerEvent[]
    readonly click: MouseEvent[]
    readonly touchstart: TouchEvent[]
    readonly touchmove: TouchEvent[]
    readonly touchend: TouchEvent[]
}

type Fixture = {
    readonly target: HTMLElement
    readonly descendant: HTMLElement
    readonly sibling: HTMLElement
    readonly calls: DragCalls
    readonly siblingCalls: SiblingCalls
    readonly targetTouchCalls: TouchEvent[]
    readonly isDragging: () => boolean
    unmount: () => void
    destroy: () => void
}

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
    document.body.style.userSelect = ''
    document.body.style.removeProperty('-webkit-user-select')
})

function selectStartEvent(): Event {
    return new Event('selectstart', { bubbles: true, cancelable: true })
}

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

function clickEvent(): MouseEvent {
    return new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
    })
}

function touchEvent(type: string): TouchEvent {
    return new TouchEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
    })
}

function createFixture(): Fixture {
    const calls: DragCalls = { start: [], move: [], end: 0 }
    const siblingCalls: SiblingCalls = {
        pointerdown: [],
        click: [],
        touchstart: [],
        touchmove: [],
        touchend: [],
    }
    const targetTouchCalls: TouchEvent[] = []
    const targetRef = ref<HTMLElement | null>(null)
    let drag: ExclusivePointerDrag | null = null

    const TestComponent = defineComponent({
        setup() {
            drag = useExclusivePointerDrag(targetRef, {
                onStart: (clientX) => calls.start.push(clientX),
                onMove: (clientX) => calls.move.push(clientX),
                onEnd: () => {
                    calls.end += 1
                },
            })

            return () => h('div', [
                h('div', {
                    ref: targetRef,
                    onPointerdown: (event: PointerEvent) => drag!.handlePointerDown(event),
                    onTouchstart: (event: TouchEvent) => targetTouchCalls.push(event),
                    onTouchmove: (event: TouchEvent) => targetTouchCalls.push(event),
                    onTouchend: (event: TouchEvent) => targetTouchCalls.push(event),
                }, [
                    h('span'),
                ]),
                h('button', {
                    onPointerdown: (event: PointerEvent) => siblingCalls.pointerdown.push(event),
                    onClick: (event: MouseEvent) => siblingCalls.click.push(event),
                    onTouchstart: (event: TouchEvent) => siblingCalls.touchstart.push(event),
                    onTouchmove: (event: TouchEvent) => siblingCalls.touchmove.push(event),
                    onTouchend: (event: TouchEvent) => siblingCalls.touchend.push(event),
                }),
            ])
        },
    })

    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(TestComponent)
    app.mount(host)

    const target = targetRef.value
    const descendant = host.querySelector('span')
    const sibling = host.querySelector('button')
    assert.ok(target)
    assert.ok(descendant)
    assert.ok(sibling)
    assert.ok(drag)

    let mounted = true

    const fixture: Fixture = {
        target,
        descendant,
        sibling,
        calls,
        siblingCalls,
        targetTouchCalls,
        isDragging: () => drag!.isDragging.value,
        unmount() {
            if (!mounted) return
            mounted = false
            app.unmount()
        },
        destroy() {
            if (mounted) {
                mounted = false
                app.unmount()
            }
            host.remove()
        },
    }

    fixtures.push(fixture)
    return fixture
}

describe('useExclusivePointerDrag', () => {
    it('starts a mouse drag from a primary press and keeps tracking moves outside the target', () => {
        const fixture = createFixture()

        const pointerDown = pointerEvent('pointerdown', { clientX: 10 })
        assert.equal(fixture.target.dispatchEvent(pointerDown), false)
        assert.equal(fixture.isDragging(), true)
        assert.deepEqual(fixture.calls.start, [10])
        assert.equal(fixture.target.hasPointerCapture(1), true)
        assert.equal(document.body.style.userSelect, 'none')
        assert.equal(window.dispatchEvent(selectStartEvent()), false)

        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 40 }))
        assert.deepEqual(fixture.calls.move, [40])

        document.body.dispatchEvent(pointerEvent('pointerup', { clientX: 45 }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.calls.end, 1)
        assert.equal(fixture.target.hasPointerCapture(1), false)
        assert.equal(document.body.style.userSelect, '')
        assert.equal(window.dispatchEvent(selectStartEvent()), true)

        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 60 }))
        assert.deepEqual(fixture.calls.move, [40])
    })

    it('supports touch pointers and releases capture on pointercancel', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', {
            pointerId: 7,
            pointerType: 'touch',
            clientX: 20,
        }))
        assert.equal(fixture.isDragging(), true)
        assert.equal(fixture.target.hasPointerCapture(7), true)

        window.dispatchEvent(pointerEvent('pointermove', {
            pointerId: 7,
            pointerType: 'touch',
            clientX: 35,
        }))
        assert.deepEqual(fixture.calls.move, [35])

        window.dispatchEvent(pointerEvent('pointercancel', {
            pointerId: 7,
            pointerType: 'touch',
        }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.target.hasPointerCapture(7), false)
        assert.equal(fixture.calls.end, 1)
        assert.equal(document.body.style.userSelect, '')
    })

    it('supports pen pointers', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', {
            pointerId: 9,
            pointerType: 'pen',
            clientX: 15,
        }))
        assert.equal(fixture.isDragging(), true)
        assert.equal(fixture.target.hasPointerCapture(9), true)
        assert.equal(window.dispatchEvent(selectStartEvent()), false)

        document.body.dispatchEvent(pointerEvent('pointermove', {
            pointerId: 9,
            pointerType: 'pen',
            clientX: 30,
        }))
        assert.deepEqual(fixture.calls.move, [30])

        window.dispatchEvent(pointerEvent('pointerup', {
            pointerId: 9,
            pointerType: 'pen',
            clientX: 32,
        }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.target.hasPointerCapture(9), false)
        assert.equal(fixture.calls.end, 1)
    })

    it('ignores a pen barrel-button press', () => {
        const fixture = createFixture()

        const barrelPress = pointerEvent('pointerdown', {
            pointerId: 9,
            pointerType: 'pen',
            button: 2,
            buttons: 2,
        })
        assert.equal(fixture.target.dispatchEvent(barrelPress), true)
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.target.hasPointerCapture(9), false)
        assert.deepEqual(fixture.calls.start, [])
        assert.equal(document.body.style.userSelect, '')
    })

    it('ignores secondary buttons and non-primary pointers', () => {
        const fixture = createFixture()

        assert.equal(fixture.target.dispatchEvent(pointerEvent('pointerdown', {
            button: 2,
            buttons: 2,
        })), true)
        assert.equal(fixture.target.dispatchEvent(pointerEvent('pointerdown', {
            isPrimary: false,
            pointerId: 2,
            pointerType: 'touch',
        })), true)

        assert.equal(fixture.isDragging(), false)
        assert.deepEqual(fixture.calls.start, [])
    })

    it('keeps a single active pointer while dragging', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))
        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 2 }))

        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 2 }))
        assert.equal(fixture.isDragging(), true)
        assert.deepEqual(fixture.calls.start, [0])

        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1 }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(document.body.style.userSelect, '')
    })

    it('blocks other pointers and page clicks until the active drag ends', () => {
        const fixture = createFixture()
        const otherPointer = { pointerId: 2, isPrimary: false, pointerType: 'touch' }

        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))
        assert.equal(fixture.isDragging(), true)

        document.body.dispatchEvent(pointerEvent('pointermove', { pointerId: 1, clientX: 40 }))
        assert.deepEqual(fixture.calls.move, [40])

        assert.equal(fixture.sibling.dispatchEvent(pointerEvent('pointerdown', otherPointer)), false)
        assert.equal(fixture.sibling.dispatchEvent(pointerEvent('pointermove', otherPointer)), false)
        assert.equal(fixture.sibling.dispatchEvent(pointerEvent('pointerdown', {
            pointerId: 4,
            isPrimary: true,
            pointerType: 'touch',
        })), false)
        assert.equal(fixture.sibling.dispatchEvent(clickEvent()), false)

        assert.equal(fixture.siblingCalls.pointerdown.length, 0)
        assert.equal(fixture.siblingCalls.click.length, 0)
        assert.equal(fixture.isDragging(), true)
        assert.equal(document.body.style.userSelect, 'none')

        document.body.dispatchEvent(pointerEvent('pointermove', { pointerId: 1, clientX: 60 }))
        assert.deepEqual(fixture.calls.move, [40, 60])

        assert.equal(window.dispatchEvent(pointerEvent('pointerup', otherPointer)), false)
        assert.equal(window.dispatchEvent(pointerEvent('pointercancel', {
            pointerId: 3,
            isPrimary: false,
            pointerType: 'touch',
        })), false)
        assert.equal(fixture.isDragging(), true)
        assert.equal(fixture.calls.end, 0)

        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1 }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.calls.end, 1)

        assert.equal(fixture.sibling.dispatchEvent(pointerEvent('pointerdown', otherPointer)), true)
        assert.equal(fixture.sibling.dispatchEvent(clickEvent()), true)
        assert.deepEqual(fixture.siblingCalls.pointerdown.map((event) => event.pointerId), [2])
        assert.equal(fixture.siblingCalls.click.length, 1)
        assert.equal(document.body.style.userSelect, '')
    })

    it('blocks touch events outside the drag target until the drag ends', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))
        assert.equal(fixture.isDragging(), true)

        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchstart')), false)
        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchmove')), false)
        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchend')), false)
        assert.equal(fixture.siblingCalls.touchstart.length, 0)
        assert.equal(fixture.siblingCalls.touchmove.length, 0)
        assert.equal(fixture.siblingCalls.touchend.length, 0)
        assert.equal(fixture.isDragging(), true)

        window.dispatchEvent(pointerEvent('pointerup', { pointerId: 1 }))
        assert.equal(fixture.isDragging(), false)

        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchstart')), true)
        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchmove')), true)
        assert.equal(fixture.sibling.dispatchEvent(touchEvent('touchend')), true)
        assert.equal(fixture.siblingCalls.touchstart.length, 1)
        assert.equal(fixture.siblingCalls.touchmove.length, 1)
        assert.equal(fixture.siblingCalls.touchend.length, 1)
    })

    it('allows touch events on the drag target and its descendants', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 1 }))

        assert.equal(fixture.target.dispatchEvent(touchEvent('touchstart')), true)
        assert.equal(fixture.target.dispatchEvent(touchEvent('touchmove')), true)
        assert.equal(fixture.target.dispatchEvent(touchEvent('touchend')), true)
        assert.equal(fixture.descendant.dispatchEvent(touchEvent('touchstart')), true)
        assert.equal(fixture.descendant.dispatchEvent(touchEvent('touchmove')), true)
        assert.equal(fixture.descendant.dispatchEvent(touchEvent('touchend')), true)
        assert.equal(fixture.targetTouchCalls.length, 6)
        assert.equal(fixture.siblingCalls.touchstart.length, 0)
        assert.equal(fixture.isDragging(), true)
    })

    it('ends the drag when pointer capture is lost', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown', { pointerId: 3 }))
        assert.equal(fixture.isDragging(), true)
        assert.equal(fixture.target.hasPointerCapture(3), true)

        fixture.target.dispatchEvent(pointerEvent('lostpointercapture', { pointerId: 3 }))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.target.hasPointerCapture(3), false)
        assert.equal(fixture.calls.end, 1)
        assert.equal(document.body.style.userSelect, '')

        window.dispatchEvent(pointerEvent('pointermove', { pointerId: 3, clientX: 50 }))
        assert.deepEqual(fixture.calls.move, [])
    })

    it('prevents the context menu only while dragging', () => {
        const fixture = createFixture()

        assert.equal(window.dispatchEvent(pointerEvent('contextmenu')), true)

        fixture.target.dispatchEvent(pointerEvent('pointerdown'))
        assert.equal(window.dispatchEvent(pointerEvent('contextmenu')), false)

        window.dispatchEvent(pointerEvent('pointerup'))
        assert.equal(window.dispatchEvent(pointerEvent('contextmenu')), true)
    })

    it('releases capture and the page lock and calls onEnd once when unmounted mid-drag', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown'))
        assert.equal(fixture.target.hasPointerCapture(1), true)
        assert.equal(document.body.style.userSelect, 'none')

        fixture.unmount()
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.calls.end, 1)
        assert.equal(fixture.target.hasPointerCapture(1), false)
        assert.equal(document.body.style.userSelect, '')

        window.dispatchEvent(pointerEvent('pointermove', { clientX: 50 }))
        window.dispatchEvent(pointerEvent('pointerup'))
        assert.deepEqual(fixture.calls.move, [])
        assert.equal(fixture.calls.end, 1)
    })

    it('ends the drag when the window loses focus', () => {
        const fixture = createFixture()

        fixture.target.dispatchEvent(pointerEvent('pointerdown'))
        assert.equal(fixture.isDragging(), true)
        assert.equal(fixture.target.hasPointerCapture(1), true)

        window.dispatchEvent(new Event('blur'))
        assert.equal(fixture.isDragging(), false)
        assert.equal(fixture.target.hasPointerCapture(1), false)
        assert.equal(fixture.calls.end, 1)
        assert.equal(document.body.style.userSelect, '')
    })

    it('throws when a press arrives without a mounted target element', () => {
        let drag: ExclusivePointerDrag | null = null
        const host = document.createElement('div')
        document.body.appendChild(host)
        const app = createApp(defineComponent({
            setup() {
                drag = useExclusivePointerDrag(ref<HTMLElement | null>(null), {
                    onMove: () => undefined,
                })
                return () => h('div')
            },
        }))

        try {
            app.mount(host)
            assert.ok(drag)
            assert.throws(
                () => drag!.handlePointerDown(pointerEvent('pointerdown')),
                /requires a mounted target element/,
            )
            assert.equal(document.body.style.userSelect, '')
        } finally {
            app.unmount()
            host.remove()
        }
    })
})
