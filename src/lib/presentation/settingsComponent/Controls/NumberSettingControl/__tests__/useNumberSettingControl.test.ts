// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, defineComponent, h, reactive } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import { useNumberSettingControl } from '../useNumberSettingControl'

const SLIDER_WIDTH = 200
const SLIDER_HEIGHT = 28

type State = {
    value: number
    label: string
    min: number
    max: number
    format: ((value: number) => string) | undefined
}

type Fixture = {
    readonly host: HTMLElement
    readonly state: State
    readonly emissions: number[]
    readonly api: ReturnType<typeof useNumberSettingControl>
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

function mountControl(overrides: Partial<State> = {}): Fixture {
    const state = reactive<State>({
        value: 50,
        label: 'Brightness',
        min: 0,
        max: 100,
        format: undefined,
        ...overrides,
    })
    const emissions: number[] = []
    let api: ReturnType<typeof useNumberSettingControl> | null = null
    const container = document.createElement('div')
    document.body.append(container)

    const TestComponent = defineComponent({
        setup() {
            api = useNumberSettingControl({
                value: () => state.value,
                label: () => state.label,
                min: () => state.min,
                max: () => state.max,
                format: () => state.format,
                onUpdate: (value: number) => {
                    emissions.push(value)
                    state.value = value
                },
            })

            return () =>
                h('div', {
                    ref: api!.sliderRef,
                    tabIndex: 0,
                    onPointerdown: api!.handlePointerDown,
                    onKeydown: api!.handleKeydown,
                })
        },
    })

    const app = createApp(TestComponent)
    app.mount(container)

    const host = container.querySelector<HTMLElement>('div')
    assert.ok(host)
    assert.ok(api)

    host.getBoundingClientRect = () => ({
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
        host,
        state,
        emissions,
        api,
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

describe('useNumberSettingControl', () => {
    it('derives the display value, fill percent and aria label', () => {
        const control = mountControl({ value: 25 })

        assert.equal(control.api.currentValue.value, 25)
        assert.equal(control.api.displayValue.value, '25.00')
        assert.equal(control.api.fillPercent.value, 25)
        assert.equal(control.api.ariaLabel.value, 'Brightness')

        control.state.format = (value) => `${value.toFixed(1)}%`
        assert.equal(control.api.displayValue.value, '25.0%')
    })

    it('measures the slider once per drag', () => {
        const control = mountControl({ value: 50 })
        const rectSpy = vi.spyOn(control.host, 'getBoundingClientRect')

        control.host.dispatchEvent(pointerEvent('pointerdown', { clientX: 10 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 40 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 70 }))

        assert.equal(rectSpy.mock.calls.length, 1)
    })

    it('requires the drag threshold and adjusts from the press anchor', () => {
        const control = mountControl({ value: 50 })

        control.host.dispatchEvent(pointerEvent('pointerdown', { clientX: 10 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 14 }))
        assert.deepEqual(control.emissions, [])

        window.dispatchEvent(pointerEvent('pointermove', { clientX: 18 }))
        assert.deepEqual(control.emissions, [54])
    })

    it('clamps drags and stops after release', () => {
        const control = mountControl({ value: 50 })

        control.host.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 400 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: -100 }))
        window.dispatchEvent(pointerEvent('pointerup'))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 150 }))

        assert.deepEqual(control.emissions, [100, 0])
    })

    it('re-bases on external value changes and steps from the new value', () => {
        const control = mountControl({ value: 50 })

        control.state.value = 80
        assert.equal(control.api.currentValue.value, 80)
        keydown(control.host, 'ArrowRight')

        assert.deepEqual(control.emissions, [81])
        assert.equal(control.api.displayValue.value, '81.00')
    })

    it('handles keyboard steps and boundaries', () => {
        const control = mountControl({ value: 50, min: 0, max: 200 })

        assert.equal(keydown(control.host, 'ArrowRight').defaultPrevented, true)
        assert.equal(keydown(control.host, 'PageUp').defaultPrevented, true)
        assert.equal(keydown(control.host, 'Home').defaultPrevented, true)
        assert.equal(keydown(control.host, 'End').defaultPrevented, true)
        assert.equal(keydown(control.host, 'ArrowDown').defaultPrevented, true)
        assert.equal(keydown(control.host, 'a').defaultPrevented, false)

        assert.deepEqual(control.emissions, [52, 72, 0, 200, 198])
    })

    it('stays idle when min equals max', () => {
        const control = mountControl({ value: 5, min: 5, max: 5 })

        control.host.dispatchEvent(pointerEvent('pointerdown', { clientX: 10 }))
        window.dispatchEvent(pointerEvent('pointermove', { clientX: 18 }))
        window.dispatchEvent(pointerEvent('pointerup'))
        keydown(control.host, 'ArrowRight')
        keydown(control.host, 'PageUp')
        keydown(control.host, 'Home')
        keydown(control.host, 'End')

        assert.deepEqual(control.emissions, [])
    })
})
