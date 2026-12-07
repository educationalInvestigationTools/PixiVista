// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, ref } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { useFloatingPosition } from '../useFloatingPosition'

type FloatingStyles = ReturnType<typeof useFloatingPosition>

type Fixture = {
    readonly container: HTMLElement
    readonly floatingStyles: FloatingStyles
    destroy: () => void
}

const fixtures: Fixture[] = []

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
})

function mountFloatingPosition(): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    let floatingStyles: FloatingStyles | null = null

    const app = createApp({
        setup() {
            const referenceRef = ref<HTMLElement | null>(null)
            const floatingRef = ref<HTMLElement | null>(null)
            floatingStyles = useFloatingPosition(referenceRef, floatingRef, {
                placement: 'top',
                offsetValue: 4,
                shiftPadding: 2,
            })

            return () => h('div', [
                h('button', { ref: referenceRef }, 'reference'),
                h('div', { ref: floatingRef }, 'floating'),
            ])
        },
    })
    app.mount(container)
    assert.ok(floatingStyles)

    let destroyed = false
    const fixture: Fixture = {
        container,
        floatingStyles,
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

describe('useFloatingPosition', () => {
    it('exposes floating styles for the supplied elements', () => {
        const fixture = mountFloatingPosition()

        assert.equal(fixture.floatingStyles.value.position, 'absolute')
        assert.ok(fixture.floatingStyles.value.left)
        assert.ok(fixture.floatingStyles.value.top)
    })
})
