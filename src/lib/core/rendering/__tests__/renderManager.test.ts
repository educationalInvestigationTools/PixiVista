// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RenderLayer } from '@/core/rendering/renderLayer'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderManager } from '@/core/rendering/renderManager'
import { GetPerformanceMetricsEventLabel } from '@/application/querys/getPerformanceMetrics'
import { EventMediator } from '@/utils/eventMediator'

const mocks = vi.hoisted(() => ({
    init: vi.fn(async () => {}),
    destroy: vi.fn(),
    setResolutionProportion: vi.fn(),
    applyPendingState: vi.fn(),
    tickerCallbacks: [] as Array<() => void>,
    tickerAdd: vi.fn((callback: () => void) => {
        mocks.tickerCallbacks.push(callback)
    }),
    stageAddChild: vi.fn(),
}))

vi.mock('@/core/rendering/pixiRenderer', () => ({
    PixiRenderer: class {
        isInitialized = false
        init = async (...args: Parameters<typeof mocks.init>) => {
            await mocks.init(...args)
            this.isInitialized = true
        }
        destroy = mocks.destroy
        setResolutionProportion = mocks.setResolutionProportion
        applyPendingState = mocks.applyPendingState
        get resolution() {
            return 2
        }

        app = {
            ticker: {
                maxFPS: 0,
                elapsedMS: 16.67,
                add: mocks.tickerAdd,
            },
            stage: {
                addChild: mocks.stageAddChild,
            },
            renderer: {},
        }

        sizeData() {
            return { width: 100, height: 100 }
        }
    },
}))

function createLayer(): RenderLayer<LayoutDesign> {
    return {
        container: {},
        markAsDirty: vi.fn(),
        requestSize: vi.fn(),
        Draw: vi.fn(),
    } as unknown as RenderLayer<LayoutDesign>
}

function createElement(): HTMLElement {
    return document.createElement('div')
}

beforeEach(() => {
    vi.clearAllMocks()
    mocks.tickerCallbacks.length = 0
})

describe('RenderManager canvas ownership', () => {
    it('appends a canvas and removes it on destroy', () => {
        const element = createElement()
        const manager = new RenderManager(element, new EventMediator())

        expect(element.querySelector('canvas')).not.toBeNull()

        manager.destroy()

        expect(element.querySelector('canvas')).toBeNull()
        expect(mocks.destroy).not.toHaveBeenCalled()
    })

    it('destroys the Pixi renderer once after a successful init', async () => {
        const manager = new RenderManager(createElement(), new EventMediator())
        await manager.init(createLayer())

        manager.destroy()
        manager.destroy()

        expect(mocks.destroy).toHaveBeenCalledTimes(1)
    })

    it('cleans up when Pixi initialization fails', async () => {
        const element = createElement()
        const manager = new RenderManager(element, new EventMediator())
        mocks.init.mockRejectedValueOnce(new Error('pixi failed'))

        await expect(manager.init(createLayer())).rejects.toThrow('pixi failed')

        expect(mocks.destroy).not.toHaveBeenCalled()
        expect(element.querySelector('canvas')).toBeNull()
    })

    it('rejects initialization after destroy', async () => {
        const manager = new RenderManager(createElement(), new EventMediator())
        manager.destroy()

        await expect(manager.init(createLayer())).rejects.toThrow(
            'RenderManager cannot be initialized after destroy',
        )
    })

    it('reports a metrics publish failure once', async () => {
        const mediator = new EventMediator()
        const manager = new RenderManager(createElement(), mediator)
        await manager.init(createLayer())
        mediator.addHandler(GetPerformanceMetricsEventLabel, async () => {
            throw new Error('publish failed')
        })
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

        mocks.tickerCallbacks[0]!()
        mocks.tickerCallbacks[1]!()
        await vi.waitFor(() => expect(consoleSpy).toHaveBeenCalledTimes(1))
        mocks.tickerCallbacks[0]!()
        mocks.tickerCallbacks[1]!()
        await Promise.resolve()

        expect(consoleSpy).toHaveBeenCalledTimes(1)
        manager.destroy()
    })
})
