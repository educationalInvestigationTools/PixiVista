// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, reactive } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import SliderComponent from '../SliderComponent.vue'
import type { SliderViewPort } from '../types'

vi.mock('@floating-ui/vue', async () => {
    const { ref } = await import('vue')
    return {
        useFloating: () => ({ floatingStyles: ref({}) }),
        autoUpdate: () => {},
        offset: () => ({}),
        flip: () => ({}),
        shift: () => ({}),
    }
})

vi.mock('@vueuse/core', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@vueuse/core')>()
    return {
        ...actual,
        onClickOutside: () => {},
    }
})

const UPPER_BOUND_SECONDS = 600
const LENGTH_SECONDS = 120
const TRACK_WIDTH = 400
const TRACK_HEIGHT = 40

type SliderProps = {
    viewPortUpperBound: number
    currentViewPort: SliderViewPort
}

type Fixture = {
    readonly trackArea: HTMLElement
    readonly thumb: HTMLElement
    readonly thumbHit: HTMLElement
    readonly emissions: SliderViewPort[]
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

function expectedViewPort(currentPositionSeconds: number): SliderViewPort {
    return { currentPositionSeconds, lengthSeconds: LENGTH_SECONDS }
}

function mountSlider(): Fixture {
    const props = reactive<SliderProps>({
        viewPortUpperBound: UPPER_BOUND_SECONDS,
        currentViewPort: { currentPositionSeconds: 0, lengthSeconds: LENGTH_SECONDS },
    })
    const emissions: SliderViewPort[] = []
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () =>
            h(SliderComponent, {
                ...props,
                'onUpdate:viewPort': (viewPort: SliderViewPort) => {
                    emissions.push(viewPort)
                    props.currentViewPort = viewPort
                },
            }),
    })
    app.mount(container)

    const trackArea = container.querySelector<HTMLElement>('.slider__track-area')
    const thumb = container.querySelector<HTMLElement>('.slider__thumb')
    const thumbHit = container.querySelector<HTMLElement>('.slider__thumb-hit')
    assert.ok(trackArea)
    assert.ok(thumb)
    assert.ok(thumbHit)

    trackArea.getBoundingClientRect = () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: TRACK_WIDTH,
        bottom: TRACK_HEIGHT,
        width: TRACK_WIDTH,
        height: TRACK_HEIGHT,
        toJSON: () => ({}),
    })

    let mounted = true

    const fixture: Fixture = {
        trackArea,
        thumb,
        thumbHit,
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

describe('slider drag origin', () => {
    it('ignores presses outside the thumb and its hit area', () => {
        const slider = mountSlider()
        const pressTargets = [
            slider.trackArea,
            slider.trackArea.querySelector('.slider__track'),
            slider.trackArea.closest('.slider__row--slider'),
            document.querySelector('.slider__row--info'),
            document.querySelector('.editable-time__readout'),
        ]

        for (const pressTarget of pressTargets) {
            assert.ok(pressTarget)
            pressTarget.dispatchEvent(pointerEvent('pointerdown', { clientX: 50 }))
            document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 250 }))
            document.body.dispatchEvent(pointerEvent('pointerup', { clientX: 250 }))
        }

        assert.deepEqual(slider.emissions, [])
        assert.equal(slider.trackArea.hasPointerCapture(1), false)
        assert.equal(document.body.style.userSelect, '')
    })

    it('starts a drag from the thumb, focuses the track area, and emits the view port', () => {
        const slider = mountSlider()

        slider.thumb.dispatchEvent(pointerEvent('pointerdown', { clientX: 20 }))
        assert.equal(slider.trackArea.hasPointerCapture(1), true)
        assert.equal(document.activeElement, slider.trackArea)

        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 100 }))
        assert.deepEqual(slider.emissions, [expectedViewPort(120)])

        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 250 }))
        assert.deepEqual(slider.emissions, [expectedViewPort(120), expectedViewPort(300)])

        document.body.dispatchEvent(pointerEvent('pointerup', { clientX: 250 }))
        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 350 }))
        assert.deepEqual(slider.emissions, [expectedViewPort(120), expectedViewPort(300)])
    })

    it('starts a drag from the thumb hit area and clamps moves outside the track', () => {
        const slider = mountSlider()
        assert.equal(slider.thumbHit.getAttribute('aria-hidden'), 'true')

        slider.thumbHit.dispatchEvent(pointerEvent('pointerdown', { clientX: 100 }))
        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: 200 }))
        assert.deepEqual(slider.emissions, [expectedViewPort(240)])

        document.body.dispatchEvent(pointerEvent('pointermove', { clientX: TRACK_WIDTH + 5000 }))
        assert.deepEqual(slider.emissions, [expectedViewPort(240), expectedViewPort(480)])

        document.body.dispatchEvent(pointerEvent('pointerup', { clientX: TRACK_WIDTH + 5000 }))
        assert.equal(slider.trackArea.hasPointerCapture(1), false)
    })
})
