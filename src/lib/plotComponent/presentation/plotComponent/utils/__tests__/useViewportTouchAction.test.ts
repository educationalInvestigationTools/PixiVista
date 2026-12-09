// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h } from 'vue'
import { useViewportTouchAction } from '@/plotComponent/presentation/plotComponent/utils/useViewportTouchAction'

type Listener = () => void

const listeners = new Set<Listener>()

const visualViewport = {
    scale: 1,
    addEventListener: vi.fn((_event: string, listener: Listener) => {
        listeners.add(listener)
    }),
    removeEventListener: vi.fn((_event: string, listener: Listener) => {
        listeners.delete(listener)
    }),
}

let restoreViewport: (() => void) | null = null

beforeEach(() => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    restoreViewport = () => {
        if (descriptor === undefined) {
            delete (window as { visualViewport?: unknown }).visualViewport
        } else {
            Object.defineProperty(window, 'visualViewport', descriptor)
        }
    }
    Object.defineProperty(window, 'visualViewport', {
        configurable: true,
        value: visualViewport,
    })
    visualViewport.scale = 1
    listeners.clear()
    vi.clearAllMocks()
})

afterEach(() => {
    restoreViewport?.()
})

function mountComposable(): {
    app: ReturnType<typeof createApp>
    onScaleChange: ReturnType<typeof vi.fn>
    applyCurrentViewportScale: () => void
} {
    const onScaleChange = vi.fn()
    let applyCurrentViewportScale: () => void = () => {}

    const app = createApp(
        defineComponent({
            setup() {
                const api = useViewportTouchAction(onScaleChange)
                applyCurrentViewportScale = api.applyCurrentViewportScale
                return () => h('div')
            },
        }),
    )
    app.mount(document.createElement('div'))

    return { app, onScaleChange, applyCurrentViewportScale }
}

function emitResize() {
    for (const listener of listeners) {
        listener()
    }
}

describe('useViewportTouchAction', () => {
    it('applies the current scale through the callback', () => {
        const { app, onScaleChange, applyCurrentViewportScale } = mountComposable()

        visualViewport.scale = 2
        applyCurrentViewportScale()
        expect(onScaleChange).toHaveBeenLastCalledWith(true)

        visualViewport.scale = 1
        applyCurrentViewportScale()
        expect(onScaleChange).toHaveBeenLastCalledWith(false)

        app.unmount()
    })

    it('listens for visual viewport resizes and removes the listener on unmount', () => {
        const { app, onScaleChange } = mountComposable()

        expect(visualViewport.addEventListener).toHaveBeenCalledWith(
            'resize',
            expect.any(Function),
        )

        visualViewport.scale = 2
        emitResize()
        expect(onScaleChange).toHaveBeenCalledWith(true)

        app.unmount()

        expect(visualViewport.removeEventListener).toHaveBeenCalledWith(
            'resize',
            expect.any(Function),
        )
        expect(listeners.size).toBe(0)
    })
})
