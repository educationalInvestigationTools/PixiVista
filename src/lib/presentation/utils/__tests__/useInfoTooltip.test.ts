// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { INFO_TOOLTIP_TRIGGER_ATTRIBUTE, useInfoTooltip } from '../useInfoTooltip'

type Api = ReturnType<typeof useInfoTooltip>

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

function mountInfoTooltip(): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    let api: Api | null = null

    const app = createApp({
        setup() {
            const instance = useInfoTooltip()
            api = instance

            return () => h('div', [
                h('button', {
                    ref: instance.triggerRef,
                    class: 'trigger',
                    [INFO_TOOLTIP_TRIGGER_ATTRIBUTE]: '',
                }, 'trigger'),
                h('div', { ref: instance.tooltipRef, class: 'tooltip' }, 'description'),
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

describe('useInfoTooltip', () => {
    it('creates a unique stable id per instance', () => {
        const first = mountInfoTooltip()
        const second = mountInfoTooltip()

        assert.match(first.api.tooltipId, /^setting-info-tooltip-\d+$/)
        assert.match(second.api.tooltipId, /^setting-info-tooltip-\d+$/)
        assert.notEqual(first.api.tooltipId, second.api.tooltipId)
    })

    it('binds the trigger and tooltip refs and exposes floating styles', () => {
        const fixture = mountInfoTooltip()

        assert.ok(fixture.api.triggerRef.value)
        assert.equal(fixture.api.triggerRef.value.className, 'trigger')
        assert.ok(fixture.api.tooltipRef.value)
        assert.equal(fixture.api.tooltipRef.value.className, 'tooltip')
        assert.ok(fixture.api.floatingStyles.value)
    })

    it('toggles its own open state', () => {
        const fixture = mountInfoTooltip()

        assert.equal(fixture.api.isOpen.value, false)
        fixture.api.toggle()
        assert.equal(fixture.api.isOpen.value, true)
        fixture.api.toggle()
        assert.equal(fixture.api.isOpen.value, false)
    })

    it('allows only one tooltip open at a time', () => {
        const first = mountInfoTooltip()
        const second = mountInfoTooltip()

        first.api.toggle()
        assert.equal(first.api.isOpen.value, true)

        second.api.toggle()
        assert.equal(second.api.isOpen.value, true)
        assert.equal(first.api.isOpen.value, false)
    })
})
