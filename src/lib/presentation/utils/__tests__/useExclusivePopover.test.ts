// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, ref } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { useExclusivePopover } from '../useExclusivePopover'

type Api = ReturnType<typeof useExclusivePopover>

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

function pointerEvent(type: string): PointerEvent {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
    })
}

function mountPopover(): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    let api: Api | null = null

    const app = createApp({
        setup() {
            const triggerRef = ref<HTMLElement | null>(null)
            const contentRef = ref<HTMLElement | null>(null)
            api = useExclusivePopover({ triggerRef, contentRef })

            return () => h('div', [
                h('button', { ref: triggerRef, class: 'trigger' }, 'trigger'),
                h('div', { ref: contentRef, class: 'content' }, 'content'),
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

describe('useExclusivePopover', () => {
    it('toggles its own open state', () => {
        const fixture = mountPopover()

        assert.equal(fixture.api.isOpen.value, false)
        fixture.api.toggle()
        assert.equal(fixture.api.isOpen.value, true)
        fixture.api.toggle()
        assert.equal(fixture.api.isOpen.value, false)
    })

    it('keeps only one popover open across component instances', () => {
        const first = mountPopover()
        const second = mountPopover()

        first.api.toggle()
        assert.equal(first.api.isOpen.value, true)

        second.api.toggle()
        assert.equal(second.api.isOpen.value, true)
        assert.equal(first.api.isOpen.value, false)
    })

    it('closes when pointerdown happens outside the trigger and content', () => {
        const fixture = mountPopover()
        fixture.api.toggle()

        const outside = document.createElement('button')
        document.body.append(outside)
        outside.dispatchEvent(pointerEvent('pointerdown'))

        assert.equal(fixture.api.isOpen.value, false)
    })

    it('stays open when pointerdown happens on the trigger or content', () => {
        const fixture = mountPopover()
        fixture.api.toggle()

        fixture.container.querySelector<HTMLElement>('.trigger')!.dispatchEvent(pointerEvent('pointerdown'))
        assert.equal(fixture.api.isOpen.value, true)

        fixture.container.querySelector<HTMLElement>('.content')!.dispatchEvent(pointerEvent('pointerdown'))
        assert.equal(fixture.api.isOpen.value, true)
    })

    it('closes on Escape from anywhere', () => {
        const fixture = mountPopover()
        fixture.api.toggle()

        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

        assert.equal(fixture.api.isOpen.value, false)
    })

    it('closes when the page scrolls', () => {
        const fixture = mountPopover()
        fixture.api.toggle()

        window.dispatchEvent(new Event('scroll'))

        assert.equal(fixture.api.isOpen.value, false)
    })

    it('closes on unmount and leaves the shared state usable', () => {
        const first = mountPopover()
        first.api.toggle()
        first.destroy()

        const second = mountPopover()
        second.api.toggle()

        assert.equal(second.api.isOpen.value, true)
    })

    it('allows close to be called more than once', () => {
        const fixture = mountPopover()

        fixture.api.close()
        fixture.api.toggle()
        fixture.api.close()
        fixture.api.close()

        assert.equal(fixture.api.isOpen.value, false)
    })
})
