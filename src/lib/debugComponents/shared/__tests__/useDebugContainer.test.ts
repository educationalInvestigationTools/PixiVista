// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h } from 'vue'
import type { ComponentApi, ComponentContainer } from '@/core/componentContainer'
import {
    formatDebugInitError,
    useDebugContainer,
} from '@/debugComponents/shared/useDebugContainer'

type FakeContainer = {
    init: ReturnType<typeof vi.fn>
    destroy: ReturnType<typeof vi.fn>
    eventMediator: Record<string, never>
}

function buildContainer(): FakeContainer {
    return {
        init: vi.fn(async () => {}),
        destroy: vi.fn(async () => {}),
        eventMediator: {},
    }
}

function mountHelper(container: FakeContainer, onReady = vi.fn()) {
    let api!: ReturnType<
        typeof useDebugContainer<ComponentApi, ComponentContainer<ComponentApi>>
    >

    const app = createApp(
        defineComponent({
            setup() {
                api = useDebugContainer<ComponentApi, ComponentContainer<ComponentApi>>(
                    () => container as unknown as ComponentContainer<ComponentApi>,
                    onReady,
                )
                return () => h('div', { ref: api.htmlContainerRef })
            },
        }),
    )
    app.mount(document.createElement('div'))

    return { app, api, onReady }
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('formatDebugInitError', () => {
    it('includes the underlying error message', () => {
        expect(formatDebugInitError(new Error('boom'))).toBe(
            'Unable to initialize the debug view: boom',
        )
    })
})

describe('useDebugContainer', () => {
    it('initializes the container and calls onReady', async () => {
        const container = buildContainer()
        const { app, api, onReady } = mountHelper(container)

        await vi.waitFor(() => expect(container.init).toHaveBeenCalledTimes(1))

        expect(onReady).toHaveBeenCalledWith(container)
        expect(api.initError.value).toBe('')
        expect(container.destroy).not.toHaveBeenCalled()
        app.unmount()
    })

    it('reports init failures, destroys the container and clears the reference', async () => {
        const error = new Error('init failed')
        const container = buildContainer()
        container.init.mockRejectedValueOnce(error)
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const { app, api } = mountHelper(container)

        await vi.waitFor(() => expect(api.initError.value).not.toBe(''))

        expect(api.initError.value).toContain('init failed')
        expect(api.containerRef.value).toBeNull()
        expect(container.destroy).toHaveBeenCalledTimes(1)
        expect(consoleSpy).toHaveBeenCalled()
        app.unmount()
    })

    it('destroys the container on unmount and reports cleanup failures', async () => {
        const container = buildContainer()
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const { app } = mountHelper(container)

        await vi.waitFor(() => expect(container.init).toHaveBeenCalledTimes(1))
        container.destroy.mockRejectedValueOnce(new Error('destroy failed'))
        app.unmount()

        expect(container.destroy).toHaveBeenCalledTimes(1)
        await vi.waitFor(() => expect(consoleSpy).toHaveBeenCalled())
    })
})
