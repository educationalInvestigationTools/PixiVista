// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import {
    DEFAULT_PLATFORM_MODIFIER_LABEL,
    MAC_PLATFORM_MODIFIER_LABEL,
} from '@/plotComponent/presentation/plotComponent/utils/zoomModifiers'
import ZoomToolbar from '../ZoomToolbar.vue'

type ZoomToolbarProps = {
    canZoomIn: boolean
    canZoomOut: boolean
    resetDisabled: boolean
    modifierLabel: string
    resetWindowLabel: string
    helpId: string
}

type EmittedEvent = 'zoomIn' | 'zoomOut' | 'reset'

const HELP_ID = 'plot-help'
const GROUP_LABEL = 'Plot zoom controls'
const ZOOM_OUT_LABEL = 'Zoom out'
const ZOOM_IN_LABEL = 'Zoom in'
const RESET_LABEL = 'Reset view'
const HINT_SUFFIX = ' + scroll to zoom'
const INITIAL_WINDOW_LABEL = '0–10'
const RESET_TITLE = `Reset view to ${INITIAL_WINDOW_LABEL} s`

const DEFAULT_PROPS: ZoomToolbarProps = {
    canZoomIn: true,
    canZoomOut: true,
    resetDisabled: false,
    modifierLabel: DEFAULT_PLATFORM_MODIFIER_LABEL,
    resetWindowLabel: INITIAL_WINDOW_LABEL,
    helpId: HELP_ID,
}

let cleanup: (() => void) | null = null

afterEach(() => {
    cleanup?.()
    cleanup = null
    document.body.replaceChildren()
})

function mountToolbar(overrides: Partial<ZoomToolbarProps> = {}) {
    const props = reactive<ZoomToolbarProps>({ ...DEFAULT_PROPS, ...overrides })
    const emitted: EmittedEvent[] = []
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () =>
            h('div', [
                h(ZoomToolbar, {
                    ...props,
                    onZoomIn: () => emitted.push('zoomIn'),
                    onZoomOut: () => emitted.push('zoomOut'),
                    onReset: () => emitted.push('reset'),
                }),
                h('p', { id: props.helpId }, 'Plot help'),
            ]),
    })
    app.mount(container)
    cleanup = () => {
        app.unmount()
        container.remove()
    }

    return { container, props, emitted }
}

function toolbar(container: HTMLElement): HTMLElement {
    const element = container.querySelector<HTMLElement>('.zoom-toolbar')
    assert.ok(element)
    return element
}

function button(container: HTMLElement, label: string): HTMLButtonElement {
    const element = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
    assert.ok(element)
    return element
}

function hint(container: HTMLElement): HTMLElement {
    const element = container.querySelector<HTMLElement>('.zoom-toolbar__hint')
    assert.ok(element)
    return element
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

describe('zoom toolbar rendering', () => {
    it('reflects the disabled states from its props', async () => {
        const { container, props } = mountToolbar({
            canZoomIn: false,
            canZoomOut: false,
            resetDisabled: true,
        })

        assert.equal(button(container, ZOOM_OUT_LABEL).disabled, true)
        assert.equal(button(container, ZOOM_IN_LABEL).disabled, true)
        assert.equal(button(container, RESET_LABEL).disabled, true)

        props.canZoomIn = true
        props.canZoomOut = true
        props.resetDisabled = false
        await nextTick()

        assert.equal(button(container, ZOOM_OUT_LABEL).disabled, false)
        assert.equal(button(container, ZOOM_IN_LABEL).disabled, false)
        assert.equal(button(container, RESET_LABEL).disabled, false)
    })

    it('exposes a labelled control group described by the shared help text', () => {
        const { container } = mountToolbar()
        const group = container.querySelector<HTMLElement>('[role="group"]')

        assert.ok(group)
        assert.equal(group.getAttribute('aria-label'), GROUP_LABEL)
        assert.equal(group.getAttribute('aria-describedby'), HELP_ID)
        assert.ok(container.querySelector(`#${HELP_ID}`))
        assert.equal(button(container, ZOOM_OUT_LABEL).getAttribute('type'), 'button')
        assert.equal(button(container, ZOOM_IN_LABEL).getAttribute('type'), 'button')
        assert.equal(button(container, RESET_LABEL).getAttribute('type'), 'button')
        assert.equal(button(container, RESET_LABEL).title, RESET_TITLE)
    })

    it('builds the reset title from the reset window label', async () => {
        const { container, props } = mountToolbar({
            resetWindowLabel: '5–25',
        })

        assert.equal(button(container, RESET_LABEL).title, 'Reset view to 5–25 s')

        props.resetWindowLabel = INITIAL_WINDOW_LABEL
        await nextTick()

        assert.equal(button(container, RESET_LABEL).title, RESET_TITLE)
    })

    it('shows the platform modifier in the persistent hint', async () => {
        const { container, props } = mountToolbar({
            modifierLabel: MAC_PLATFORM_MODIFIER_LABEL,
        })

        assert.equal(hint(container).textContent?.trim(), MAC_PLATFORM_MODIFIER_LABEL + HINT_SUFFIX)

        props.modifierLabel = DEFAULT_PLATFORM_MODIFIER_LABEL
        await nextTick()

        assert.equal(
            hint(container).textContent?.trim(),
            DEFAULT_PLATFORM_MODIFIER_LABEL + HINT_SUFFIX,
        )
    })
})

describe('zoom toolbar controls', () => {
    it('emits one event per enabled button click in display order', () => {
        const { container, emitted } = mountToolbar()

        button(container, ZOOM_OUT_LABEL).click()
        button(container, ZOOM_IN_LABEL).click()
        button(container, RESET_LABEL).click()

        assert.deepEqual(emitted, ['zoomOut', 'zoomIn', 'reset'])
    })

    it('does not emit from disabled buttons', () => {
        const { container, emitted } = mountToolbar({
            canZoomIn: false,
            canZoomOut: false,
            resetDisabled: true,
        })

        button(container, ZOOM_OUT_LABEL).click()
        button(container, ZOOM_IN_LABEL).click()
        button(container, RESET_LABEL).click()

        assert.deepEqual(emitted, [])
    })
})

describe('zoom toolbar wheel handling', () => {
    it('prevents Ctrl+wheel page zoom without changing the plot view', () => {
        const { container, emitted } = mountToolbar()

        const event = dispatchWheel(button(container, ZOOM_IN_LABEL), { ctrlKey: true })

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(emitted, [])
    })

    it('prevents Meta+wheel page zoom without changing the plot view', () => {
        const { container, emitted } = mountToolbar()

        const event = dispatchWheel(hint(container), { metaKey: true })

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(emitted, [])
    })

    it('lets a plain wheel through without emitting', () => {
        const { container, emitted } = mountToolbar()

        const event = dispatchWheel(toolbar(container), { deltaY: -100 })

        assert.equal(event.defaultPrevented, false)
        assert.deepEqual(emitted, [])
    })
})
