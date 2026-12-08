import { DestroyCommand } from '@/application/commands/destroyCommand'
import type { ObserverLifecycle } from '@/core/observer'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { RenderLayer } from '@/core/rendering/renderLayer'
import { RenderManager } from '@/core/rendering/renderManager'
import type { CanvasTouchAction } from '@/core/types/canvasTouchAction'
import { EventMediator } from '@/utils/eventMediator'

export type { CanvasTouchAction } from '@/core/types/canvasTouchAction'

export interface ComponentApi {
    readonly Component: RenderLayer<LayoutDesign>
}

export class ContainerDestroyedDuringInitError extends Error {
    constructor() {
        super('ComponentContainer was destroyed during initialization')
    }
}

export interface ContainerContext<TApi extends ComponentApi> {
    readonly componentApi: TApi
    readonly renderManager: RenderManager
}

export interface ContainerConfiguration {
    readonly observers?: readonly ObserverLifecycle[]
    readonly dispose?: () => void | Promise<void>
}

type ContainerState = 'idle' | 'initializing' | 'ready' | 'destroyed'

export abstract class ComponentContainer<TApi extends ComponentApi> {
    readonly eventMediator: EventMediator = new EventMediator()

    private observers: ObserverLifecycle[] = []
    private dispose: (() => void | Promise<void>) | null = null
    private state: ContainerState = 'idle'
    private rendererInitialized = false
    private destroyRequested = false
    private destroyPromise: Promise<void> | null = null
    private destroyCompletion: Promise<void> | null = null
    private resolveDestroyCompletion: (() => void) | null = null
    private rejectDestroyCompletion: ((reason: unknown) => void) | null = null

    async init(htmlElement: HTMLElement): Promise<void> {
        if (this.state !== 'idle') {
            throw new Error(
                `ComponentContainer cannot be initialized from state "${this.state}"`,
            )
        }

        this.state = 'initializing'

        try {
            const renderManager = this.createRenderManager(htmlElement)
            const componentApi = this.createComponentApi()
            await renderManager.init(componentApi.Component)
            this.rendererInitialized = true

            if (this.destroyRequested) {
                await this.startDestroy()
                throw new ContainerDestroyedDuringInitError()
            }

            this.applyCanvasTouchAction(htmlElement)
            const configuration = await this.configure({ componentApi, renderManager })
            this.observers = [...(configuration.observers ?? [])]
            this.dispose = configuration.dispose ?? null

            if (this.destroyRequested) {
                await this.startDestroy()
                throw new ContainerDestroyedDuringInitError()
            }

            for (const observer of this.observers) {
                await observer.init()
            }

            if (this.destroyRequested) {
                await this.startDestroy()
                throw new ContainerDestroyedDuringInitError()
            }

            this.state = 'ready'
        } catch (error) {
            if (this.destroyPromise !== null) {
                throw error
            }

            try {
                await this.startDestroy()
            } catch (cleanupError) {
                throw new AggregateError(
                    [error, cleanupError],
                    'ComponentContainer initialization failed and cleanup also failed',
                )
            }
            throw error
        }
    }

    async destroy(): Promise<void> {
        if (this.state === 'idle') {
            return
        }

        if (this.state === 'destroyed') {
            return this.destroyPromise ?? Promise.resolve()
        }

        if (this.state === 'initializing') {
            this.destroyRequested = true
            return this.waitForDestroy()
        }

        return this.startDestroy()
    }

    protected abstract createComponentApi(): TApi

    protected configure(
        _context: ContainerContext<TApi>,
    ): ContainerConfiguration | Promise<ContainerConfiguration> {
        return {}
    }

    protected get canvasTouchAction(): CanvasTouchAction | undefined {
        return undefined
    }

    protected createRenderManager(htmlElement: HTMLElement): RenderManager {
        return new RenderManager(htmlElement, this.eventMediator)
    }

    private async startDestroy(): Promise<void> {
        if (this.destroyPromise !== null) {
            return this.destroyPromise
        }

        this.state = 'destroyed'
        this.destroyPromise = this.cleanup().then(
            () => this.resolveDestroy(),
            (error) => {
                this.rejectDestroy(error)
                throw error
            },
        )

        return this.destroyPromise
    }

    private async cleanup(): Promise<void> {
        const observers = this.observers
        const dispose = this.dispose
        this.observers = []
        this.dispose = null

        const failures: unknown[] = []

        for (const observer of observers) {
            try {
                await observer.destroy()
            } catch (error) {
                failures.push(error)
            }
        }

        if (dispose !== null) {
            try {
                await dispose()
            } catch (error) {
                failures.push(error)
            }
        }

        const rendererInitialized = this.rendererInitialized
        this.rendererInitialized = false

        if (rendererInitialized) {
            try {
                await this.eventMediator.publish(new DestroyCommand())
            } catch (error) {
                failures.push(error)
            }
        }

        if (failures.length === 1) {
            throw failures[0]
        }

        if (failures.length > 1) {
            throw new AggregateError(failures, 'ComponentContainer cleanup failed')
        }
    }

    private waitForDestroy(): Promise<void> {
        if (this.destroyCompletion === null) {
            this.destroyCompletion = new Promise<void>((resolve, reject) => {
                this.resolveDestroyCompletion = resolve
                this.rejectDestroyCompletion = reject
            })
        }

        return this.destroyCompletion
    }

    private resolveDestroy(): void {
        this.resolveDestroyCompletion?.()
        this.clearDestroyCompletion()
    }

    private rejectDestroy(error: unknown): void {
        this.rejectDestroyCompletion?.(error)
        this.clearDestroyCompletion()
    }

    private clearDestroyCompletion(): void {
        this.destroyCompletion = null
        this.resolveDestroyCompletion = null
        this.rejectDestroyCompletion = null
    }

    private applyCanvasTouchAction(htmlElement: HTMLElement): void {
        const touchAction = this.canvasTouchAction
        if (touchAction === undefined) {
            return
        }

        const canvas = htmlElement.querySelector('canvas')
        if (canvas === null) {
            throw new Error(
                'ComponentContainer expected the RenderManager to append a canvas',
            )
        }

        canvas.style.touchAction = touchAction
    }
}
