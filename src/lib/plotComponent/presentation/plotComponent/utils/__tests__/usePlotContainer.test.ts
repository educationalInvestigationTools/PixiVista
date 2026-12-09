// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, shallowRef } from 'vue'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import {
    PlotContainerInitError,
    PlotContainerNotCreatedError,
    usePlotContainer,
} from '@/plotComponent/presentation/plotComponent/utils/usePlotContainer'

const mocks = vi.hoisted(() => ({
    init: vi.fn(async () => {}),
    destroy: vi.fn(async () => {}),
}))

vi.mock('@/plotComponent/container/plotComponentContainer', () => ({
    PlotComponentContainer: class {
        init = mocks.init
        destroy = mocks.destroy
        eventMediator = {}
    },
}))

type PlotContainerApi = ReturnType<typeof usePlotContainer>

function mountComposable(): { app: ReturnType<typeof createApp>; api: PlotContainerApi } {
    let api!: PlotContainerApi
    const app = createApp(
        defineComponent({
            setup() {
                const containerRef = shallowRef(null)
                api = usePlotContainer({
                    containerRef,
                    signalSourcesManager: {} as SignalSourceManager,
                    workerCallback: () => ({}) as Worker,
                })
                return () => h('div')
            },
        }),
    )
    app.mount(document.createElement('div'))
    return { app, api }
}

beforeEach(() => {
    vi.clearAllMocks()
    mocks.init.mockResolvedValue(undefined)
    mocks.destroy.mockResolvedValue(undefined)
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('usePlotContainer initialization', () => {
    it('reports success and keeps the container', async () => {
        const { app, api } = mountComposable()
        const container = api.createContainer()
        const element = document.createElement('div')

        const result = await api.initializeContainer(element)

        expect(result).toEqual({ ok: true })
        expect(mocks.init).toHaveBeenCalledWith(element)
        expect(container).not.toBeNull()
        app.unmount()
    })

    it('reports failure, destroys the container and clears the reference', async () => {
        const error = new Error('pixi failed')
        mocks.init.mockRejectedValueOnce(error)
        const { app, api } = mountComposable()
        api.createContainer()

        const result = await api.initializeContainer(document.createElement('div'))

        expect(result.ok).toBe(false)
        if (result.ok) {
            throw new Error('Expected initialization to fail')
        }
        expect(result.error).toBeInstanceOf(PlotContainerInitError)
        expect(result.error.reason).toBe(error)
        expect(mocks.destroy).toHaveBeenCalledTimes(1)
        app.unmount()
    })

    it('preserves initialization and cleanup failures', async () => {
        const initError = new Error('pixi failed')
        const cleanupError = new Error('cleanup failed')
        mocks.init.mockRejectedValueOnce(initError)
        mocks.destroy.mockRejectedValueOnce(cleanupError)
        const { app, api } = mountComposable()
        api.createContainer()

        const result = await api.initializeContainer(document.createElement('div'))

        expect(result.ok).toBe(false)
        if (result.ok) {
            throw new Error('Expected initialization to fail')
        }
        expect(result.error.reason).toBeInstanceOf(AggregateError)
        expect((result.error.reason as AggregateError).errors).toEqual([
            initError,
            cleanupError,
        ])
        app.unmount()
    })

    it('reports a missing container', async () => {
        const { app, api } = mountComposable()

        const result = await api.initializeContainer(document.createElement('div'))

        expect(result.ok).toBe(false)
        if (result.ok) {
            throw new Error('Expected initialization to fail')
        }
        expect(result.error).toBeInstanceOf(PlotContainerNotCreatedError)
        app.unmount()
    })

    it('does not leave a live reference when the component unmounts during init', async () => {
        let resolveInit!: () => void
        mocks.init.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    resolveInit = resolve
                }),
        )
        const { app, api } = mountComposable()
        api.createContainer()

        const initialization = api.initializeContainer(document.createElement('div'))
        app.unmount()
        resolveInit()

        const result = await initialization
        expect(result.ok).toBe(false)
        expect(mocks.destroy).toHaveBeenCalledTimes(1)
    })
})
