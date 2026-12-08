// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { DestroyCommandEventLabel } from '@/application/commands/destroyCommand'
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
    readonly renderManagerInit = vi.fn(async (_layer: RenderLayer<LayoutDesign>) => {})
    readonly renderManager = {
        init: this.renderManagerInit,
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
        return this.renderManager
    }

    protected createComponentApi(): ComponentApi {
        return { Component: this.layer }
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
        expect(container.context?.componentApi.Component).toBe(container.layer)
        expect(container.context?.renderManager).toBe(container.renderManager)
        expect(container.observer.init).toHaveBeenCalledTimes(1)
    })

    it('applies the configured canvas touch action', async () => {
        const container = new TestContainer()
        container.touchAction = 'pan-y'
        const element = createElementWithCanvas()

        await container.init(element)

        expect(element.querySelector('canvas')?.style.touchAction).toBe('pan-y')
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await expect(container.init(document.createElement('div'))).rejects.toThrow(
            'ComponentContainer expected the RenderManager to append a canvas',
        )
        expect(destroyHandler).toHaveBeenCalledTimes(1)
    })

    it('stops observers, disposes collaborators and destroys the renderer in order', async () => {
        const order: string[] = []
        const container = new TestContainer()
        container.observer.destroy = vi.fn(async () => {
            order.push('observer')
        })
        container.configuration = {
            observers: [container.observer],
            dispose: async () => {
                order.push('dispose')
            },
        }
        container.eventMediator.addHandler(DestroyCommandEventLabel, async () => {
            order.push('renderer')
        })

        await container.init(createElementWithCanvas())
        await container.destroy()

        expect(order).toEqual(['observer', 'dispose', 'renderer'])
    })

    it('destroys only once and ignores destroy before init', async () => {
        const container = new TestContainer()
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await container.destroy()
        expect(destroyHandler).not.toHaveBeenCalled()

        await container.init(createElementWithCanvas())
        await container.destroy()
        await container.destroy()

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(destroyHandler).toHaveBeenCalledTimes(1)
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await container.init(createElementWithCanvas())

        const first = container.destroy()
        const second = container.destroy()

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(destroyHandler).not.toHaveBeenCalled()

        resolveObserverDestroy()
        await Promise.all([first, second])

        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(destroyHandler).toHaveBeenCalledTimes(1)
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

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
        expect(destroyHandler).toHaveBeenCalledTimes(1)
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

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
        expect(destroyHandler).toHaveBeenCalledTimes(1)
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

    it('does not configure when renderer init fails', async () => {
        const container = new TestContainer()
        container.renderManagerInit.mockRejectedValueOnce(new Error('renderer failed'))
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await expect(container.init(createElementWithCanvas())).rejects.toThrow(
            'renderer failed',
        )
        expect(container.context).toBeNull()
        expect(destroyHandler).not.toHaveBeenCalled()
        expect(container.observer.init).not.toHaveBeenCalled()
    })

    it('preserves initialization and cleanup failures', async () => {
        class FailingContainer extends TestContainer {
            protected configure(): ContainerConfiguration {
                throw new Error('configure failed')
            }
        }
        const container = new FailingContainer()
        container.eventMediator.addHandler(DestroyCommandEventLabel, async () => {
            throw new Error('cleanup failed')
        })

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

    it('stops all observers and destroys the renderer when an observer init fails', async () => {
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await expect(container.init(createElementWithCanvas())).rejects.toThrow(
            'observer init failed',
        )

        expect(secondObserver.init).not.toHaveBeenCalled()
        expect(container.observer.destroy).toHaveBeenCalledTimes(1)
        expect(secondObserver.destroy).toHaveBeenCalledTimes(1)
        expect(destroyHandler).toHaveBeenCalledTimes(1)
    })

    it('keeps stopping observers and destroys the renderer when an observer destroy fails', async () => {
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
        const destroyHandler = vi.fn(async () => {})
        container.eventMediator.addHandler(DestroyCommandEventLabel, destroyHandler)

        await container.init(createElementWithCanvas())

        await expect(container.destroy()).rejects.toThrow('observer destroy failed')

        expect(secondObserver.destroy).toHaveBeenCalledTimes(1)
        expect(destroyHandler).toHaveBeenCalledTimes(1)
    })

    it('aggregates multiple cleanup failures', async () => {
        const container = new TestContainer()
        container.observer.destroy = vi.fn(async () => {
            throw new Error('observer destroy failed')
        })
        container.configuration = {
            observers: [container.observer],
            dispose: async () => {
                throw new Error('dispose failed')
            },
        }
        container.eventMediator.addHandler(DestroyCommandEventLabel, async () => {
            throw new Error('renderer destroy failed')
        })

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
            'renderer destroy failed',
        ])
    })
})
