// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, ref } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { useHoverFocus } from '../useHoverFocus'

type Api = ReturnType<typeof useHoverFocus>

type Fixture = {
    readonly container: HTMLElement
    readonly api: Api
    destroy: () => void
}

const fixtures: Fixture[] = []

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
})

function pointerEvent(type: string, pointerType: string): PointerEvent {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        isPrimary: true,
        pointerType,
    })
}

function mountHoverFocus(): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    let api: Api | null = null

    const app = createApp({
        setup() {
            const triggerRef = ref<HTMLElement | null>(null)
            const instance = useHoverFocus({ triggerRef, selector: '[data-test-trigger]' })
            api = instance

            return () => h('div', [
                h('button', {
                    ref: triggerRef,
                    class: 'trigger',
                    'data-test-trigger': '',
                    onPointerdown: instance.handlePointerDown,
                    onPointerenter: instance.handlePointerEnter,
                    onPointerleave: instance.handlePointerLeave,
                    onBlur: instance.handleBlur,
                }, 'trigger'),
                h('button', { class: 'other', 'data-test-trigger': '' }, 'other'),
                h('button', { class: 'control' }, 'control'),
            ])
        },
    })
    app.mount(container)
    assert.ok(api)

    let destroyed = false
    const fixture: Fixture = {
        container,
        api,
        destroy() {
            if (destroyed) return
            destroyed = true
            app.unmount()
            container.remove()
        },
    }

    fixtures.push(fixture)
    return fixture
}

function triggerOf(container: HTMLElement): HTMLButtonElement {
    const trigger = container.querySelector<HTMLButtonElement>('.trigger')
    assert.ok(trigger)
    return trigger
}

function otherOf(container: HTMLElement): HTMLButtonElement {
    const other = container.querySelector<HTMLButtonElement>('.other')
    assert.ok(other)
    return other
}

function controlOf(container: HTMLElement): HTMLButtonElement {
    const control = container.querySelector<HTMLButtonElement>('.control')
    assert.ok(control)
    return control
}

describe('useHoverFocus', () => {
    it('tracks hover state for mouse pointers', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        assert.equal(fixture.api.isHovered.value, true)

        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        assert.equal(fixture.api.isHovered.value, false)
    })

    it('ignores touch pointers', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'touch'))

        assert.equal(fixture.api.isHovered.value, false)
        assert.equal(document.activeElement === trigger, false)
    })

    it('focuses the hovered trigger when focus is idle', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))

        assert.equal(document.activeElement === trigger, true)
    })

    it('moves focus from another trigger', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)
        const other = otherOf(fixture.container)
        other.focus()

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))

        assert.equal(document.activeElement === trigger, true)
    })

    it('does not steal focus from a control', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)
        const control = controlOf(fixture.container)
        control.focus()

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))

        assert.equal(document.activeElement === control, true)
        assert.equal(fixture.api.isHovered.value, true)
    })

    it('clears pointer-driven focus when the pointer leaves', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))

        assert.equal(document.activeElement === trigger, false)
    })

    it('clears click-driven focus when the pointer leaves', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerdown', 'mouse'))
        trigger.focus()
        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))

        assert.equal(document.activeElement === trigger, false)
    })

    it('preserves keyboard focus when the pointer crosses the trigger', () => {
        const fixture = mountHoverFocus()
        const trigger = triggerOf(fixture.container)
        trigger.focus()

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))

        assert.equal(document.activeElement === trigger, true)
    })
})
