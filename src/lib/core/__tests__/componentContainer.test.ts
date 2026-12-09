// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import {
    ComponentContainer,
    ContainerDestroyedDuringInitError,
    type CanvasTouchAction,
    type ComponentApi,
    type ContainerConfiguration,
    type ContainerContext,
} from '@/core/componentContainer'
import type { ObserverLifecycle } from '@/core/observer'
import { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import type { RenderManager } from '@/core/rendering/renderManager'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'

class TestLayer extends RenderLayer<LayoutDesign> {
    constructor() {
        super(new LayoutDesign())
    }

    protected _draw(): void {}

    get Children(): RenderLayer<LayoutDesign>[] {
        return []
    }

    protected _updatePosition(_positionData: Point2D): void {}

    protected _updateSize(_sizeData: SizeData): void {}

    protected _destroy(): void {}
}

class TestContainer extends ComponentContainer<ComponentApi> {
    readonly layer = new TestLayer()
    readonly layerDestroy = vi.spyOn(this.layer, 'destroy').mockImplementation(() => {})
    readonly renderManagerInit = vi.fn(async (_layer: RenderLayer<LayoutDesign>) => {})
    readonly renderManagerDestroy = vi.fn(async () => {})
    readonly renderManagerMock = {
        init: this.renderManagerInit,
        destroy: this.renderManagerDestroy,
        expectedWidth: 100,
    } as unknown as RenderManager
    readonly observer: ObserverLifecycle = {
        init: vi.fn(async () => {}),
        destroy: vi.fn(async () => {}),
    }
    configuration: ContainerConfiguration | null = null
    context: ContainerContext<ComponentApi> | null = null
    touchAction: CanvasTouchAction | undefined

    protected createRenderManager(_htmlElement: HTMLElement): RenderManager {
        return this.renderManagerMock
    }

    readonly apiStart = vi.fn()

    protected createComponentApi(): ComponentApi {
        return { Component: this.layer, start: this.apiStart }
    }

    protected configure(
        context: ContainerContext<ComponentApi>,
    ): ContainerConfiguration | Promise<ContainerConfiguration> {
        this.context = context
        return this.configuration ?? { observers: [this.observer] }
    }

    protected get canvasTouchAction(): CanvasTouchAction | undefined {
        return this.touchAction
    }

    updateTouchAction(action: CanvasTouchAction): void {
        this.setCanvasTouchAction(action)
    }
}

function createElementWithCanvas(): HTMLDivElement {
    const element = document.createElement('div')
    element.append(document.createElement('canvas'))
    return element
}

describe('ComponentContainer', () => {
    it('wires the render manager, component API and observers', async () => {
        const container = new TestContainer()
        const element = createElementWithCanvas()

        await container.init(element)

        expect(container.renderManagerInit).toHaveBeenCalledTimes(1)
        expect(container.renderManagerInit).toHaveBeenCalledWith(container.layer)
        expect(container.apiStart).toHaveBeenCalledTimes(1)
        expect(container.context?.componentApi.Component).toBe(container.layer)
        expect(container.context?.renderManager).toBe(container.renderManagerMock)
        expect(container.observer.init).toHaveBeenCalledTimes(1)
    })

    it('applies the configured canvas touch action', async () => {
        const container = new TestContainer()
        container.touchAction = 'pan-y'
        const element = createElementWithCanvas()

        await container.init(element)

        expect(element.querySelector('canvas')?.style.touchAction).toBe('pan-y')
    })

    it('updates the canvas touch action after initialization', async () => {
        const container = new TestContainer()
        const element = createElementWithCanvas()

        await container.init(element)
        container.updateTouchAction('auto')

        expect(element.querySelector('canvas')?.style.touchAction).toBe('auto')
        await container.destroy()
    })

    it('does not require a canvas when no touch action is configured', async () => {
        const container = new TestContainer()
        const element = document.createElement('div')

        await container.init(element)

        expect(container.observer.init).toHaveBeenCalledTimes(1)
    })

    it('fails when a touch action is configured but no canvas was appended', async () => {
        const container = new TestContainer()
        container.touchAction = 'pan-y'

        await expect(container.init(document.createElement('div'))).rejects.toThrow(
            'ComponentContainer expected the RenderManager to append a canvas',
        )
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
    })

    it('stops observers, disposes collaborators and destroys the layer and renderer in order', async () => {
        const order: string[] = []
        const container = new TestContainer()
        container.observer.destroy = vi.fn(async () => {
            order.push('observer')
        })
        container.layerDestroy.mockImplementation(() => {
            order.push('layer')
        })
        container.renderManagerDestroy.mockImplementation(async () => {
            order.push('renderer')
        })
        container.configuration = {
            observers: [container.observer],
            dispose: async () => {
                order.push('dispose')
            },
        }

        await container.init(createElementWithCanvas())
        await container.destroy()

        expect(order).toEqual(['observer', 'dispose', 'layer', 'renderer'])
    })

    it('destroys only once and ignores destroy before init', async () => {
        const container = new TestContainer()

        await container.destroy()
        expect(container.renderManagerDestroy).not.toHaveBeenCalled()

        await container.init(createElementWithCanvas())
        await container.destroy()
        await container.destroy()

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('joins concurrent destroy calls', async () => {
        const container = new TestContainer()
        let resolveObserverDestroy!: () => void
        container.observer.destroy = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveObserverDestroy = resolve
                }),
        )

        await container.init(createElementWithCanvas())

        const first = container.destroy()
        const second = container.destroy()

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).not.toHaveBeenCalled()

        resolveObserverDestroy()
        await Promise.all([first, second])

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('rejects a second init', async () => {
        const container = new TestContainer()
        const element = createElementWithCanvas()

        await container.init(element)

        await expect(container.init(element)).rejects.toThrow(
            'ComponentContainer cannot be initialized from state "ready"',
        )
        await container.destroy()
    })

    it('rejects init after destroy with the current state in the message', async () => {
        const container = new TestContainer()
        const element = createElementWithCanvas()

        await container.init(element)
        await container.destroy()

        await expect(container.init(element)).rejects.toThrow(
            'ComponentContainer cannot be initialized from state "destroyed"',
        )
    })

    it('honors a destroy request while init is in flight', async () => {
        const container = new TestContainer()
        let resolveRendererInit!: () => void
        container.renderManagerInit.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    resolveRendererInit = resolve
                }),
        )

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        const destroyPromise = container.destroy()

        expect(container.context).toBeNull()

        resolveRendererInit()

        expect(await initResult).toBeInstanceOf(ContainerDestroyedDuringInitError)
        await destroyPromise

        expect(container.context).toBeNull()
        expect(container.observer.init).not.toHaveBeenCalled()
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('honors a destroy request after configure and disposes its collaborators', async () => {
        class DeferredConfigureContainer extends TestContainer {
            resolveConfiguration!: (configuration: ContainerConfiguration) => void
            disposeSpy = vi.fn(async () => {})

            protected configure(
                context: ContainerContext<ComponentApi>,
            ): Promise<ContainerConfiguration> {
                this.context = context
                return new Promise<ContainerConfiguration>((resolve) => {
                    this.resolveConfiguration = resolve
                })
            }
        }
        const container = new DeferredConfigureContainer()

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        await vi.waitFor(() => expect(container.context).not.toBeNull())

        const destroyPromise = container.destroy()
        container.resolveConfiguration({
            observers: [container.observer],
            dispose: container.disposeSpy,
        })

        expect(await initResult).toBeInstanceOf(ContainerDestroyedDuringInitError)
        await destroyPromise

        expect(container.observer.init).not.toHaveBeenCalled()
        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(container.disposeSpy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('honors a destroy request during observer init', async () => {
        const container = new TestContainer()
        let resolveObserverInit!: () => void
        container.observer.init = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveObserverInit = resolve
                }),
        )
        container.configuration = { observers: [container.observer] }

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        await vi.waitFor(() => expect(container.observer.init).toHaveBeenCalledTimes(1))

        const destroyPromise = container.destroy()
        resolveObserverInit()

        expect(await initResult).toBeInstanceOf(ContainerDestroyedDuringInitError)
        await destroyPromise

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('rethrows cleanup failures from a destroy request without wrapping them', async () => {
        const container = new TestContainer()
        let resolveObserverInit!: () => void
        container.observer.init = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveObserverInit = resolve
                }),
        )
        container.observer.destroy = vi.fn(async () => {
            throw new Error('cleanup failed')
        })
        container.configuration = { observers: [container.observer] }

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        await vi.waitFor(() => expect(container.observer.init).toHaveBeenCalledTimes(1))

        const destroyPromise = container.destroy()
        const destroyResult = destroyPromise.then(
            () => null,
            (reason: unknown) => reason,
        )
        resolveObserverInit()

        const initError = await initResult
        const destroyError = await destroyResult

        expect(initError).toBeInstanceOf(Error)
        expect(initError).not.toBeInstanceOf(AggregateError)
        expect((initError as Error).message).toBe('cleanup failed')
        expect((destroyError as Error).message).toBe('cleanup failed')
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('settles a pending destroy when init fails', async () => {
        const container = new TestContainer()
        let rejectRendererInit!: (error: unknown) => void
        container.renderManagerInit.mockImplementationOnce(
            () =>
                new Promise<void>((_resolve, reject) => {
                    rejectRendererInit = reject
                }),
        )

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        const destroyPromise = container.destroy()

        rejectRendererInit(new Error('renderer failed'))

        const error = await initResult
        expect(error).toBeInstanceOf(Error)
        expect((error as Error).message).toBe('renderer failed')
        await destroyPromise
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('joins concurrent destroy calls while init is in flight', async () => {
        const container = new TestContainer()
        let resolveRendererInit!: () => void
        container.renderManagerInit.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    resolveRendererInit = resolve
                }),
        )

        const initResult = container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )
        const firstDestroy = container.destroy()
        const secondDestroy = container.destroy()

        resolveRendererInit()

        expect(await initResult).toBeInstanceOf(ContainerDestroyedDuringInitError)
        await Promise.all([firstDestroy, secondDestroy])
    })

    it('destroys the renderer and component layer when renderer init fails', async () => {
        const container = new TestContainer()
        container.renderManagerInit.mockRejectedValueOnce(new Error('renderer failed'))

        await expect(container.init(createElementWithCanvas())).rejects.toThrow(
            'renderer failed',
        )
        expect(container.context).toBeNull()
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
        expect(container.observer.init).not.toHaveBeenCalled()
    })

    it('destroys the renderer when the component API cannot be created', async () => {
        class FailingApiContainer extends TestContainer {
            protected createComponentApi(): ComponentApi {
                throw new Error('api failed')
            }
        }
        const container = new FailingApiContainer()

        await expect(container.init(createElementWithCanvas())).rejects.toThrow('api failed')
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('keeps destroying the renderer when the component layer destroy fails', async () => {
        const container = new TestContainer()
        container.layerDestroy.mockImplementation(() => {
            throw new Error('layer destroy failed')
        })

        await container.init(createElementWithCanvas())

        const error = await container.destroy().then(
            () => null,
            (reason: unknown) => reason,
        )

        expect((error as Error).message).toBe('layer destroy failed')
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('clears the mediator handlers after destroy', async () => {
        const container = new TestContainer()
        const handler = vi.fn(async () => {})
        container.eventMediator.addHandler('test', handler)

        await container.init(createElementWithCanvas())
        await container.destroy()
        await container.eventMediator.publish({ eventLabel: 'test' })

        expect(handler).not.toHaveBeenCalled()
    })

    it('preserves initialization and cleanup failures', async () => {
        class FailingContainer extends TestContainer {
            protected configure(): ContainerConfiguration {
                throw new Error('configure failed')
            }
        }
        const container = new FailingContainer()
        container.renderManagerDestroy.mockRejectedValueOnce(new Error('cleanup failed'))

        const error = await container.init(createElementWithCanvas()).then(
            () => null,
            (reason: unknown) => reason,
        )

        expect(error).toBeInstanceOf(AggregateError)
        const messages = (error as AggregateError).errors.map(
            (failure) => (failure as Error).message,
        )
        expect(messages).toEqual(['configure failed', 'cleanup failed'])
    })

    it('stops all observers and destroys the collaborators when an observer init fails', async () => {
        const container = new TestContainer()
        const secondObserver: ObserverLifecycle = {
            init: vi.fn(async () => {}),
            destroy: vi.fn(async () => {}),
        }
        container.observer.init = vi.fn(async () => {
            throw new Error('observer init failed')
        })
        container.configuration = {
            observers: [container.observer, secondObserver],
        }

        await expect(container.init(createElementWithCanvas())).rejects.toThrow(
            'observer init failed',
        )

        expect(secondObserver.init).not.toHaveBeenCalled()
        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(secondObserver.destroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('keeps stopping observers and destroys the collaborators when an observer destroy fails', async () => {
        const container = new TestContainer()
        const secondObserver: ObserverLifecycle = {
            init: vi.fn(async () => {}),
            destroy: vi.fn(async () => {}),
        }
        container.observer.destroy = vi.fn(async () => {
            throw new Error('observer destroy failed')
        })
        container.configuration = {
            observers: [container.observer, secondObserver],
        }

        await container.init(createElementWithCanvas())

        await expect(container.destroy()).rejects.toThrow('observer destroy failed')

        expect(secondObserver.destroy).toHaveBeenCalledTimes(1)
        expect(container.layerDestroy).toHaveBeenCalledTimes(1)
        expect(container.renderManagerDestroy).toHaveBeenCalledTimes(1)
    })

    it('aggregates multiple cleanup failures', async () => {
        const container = new TestContainer()
        container.observer.destroy = vi.fn(async () => {
            throw new Error('observer destroy failed')
        })
        container.layerDestroy.mockImplementation(() => {
            throw new Error('layer destroy failed')
        })
        container.renderManagerDestroy.mockRejectedValueOnce(new Error('renderer destroy failed'))
        container.configuration = {
            observers: [container.observer],
            dispose: async () => {
                throw new Error('dispose failed')
            },
        }

        await container.init(createElementWithCanvas())

        const error = await container.destroy().then(
            () => null,
            (reason: unknown) => reason,
        )

        expect(error).toBeInstanceOf(AggregateError)
        const messages = (error as AggregateError).errors.map(
            (failure) => (failure as Error).message,
        )
        expect(messages).toEqual([
            'observer destroy failed',
            'dispose failed',
            'layer destroy failed',
            'renderer destroy failed',
        ])
    })
})
