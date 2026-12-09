import type { ObserverLifecycle } from '@/core/observer'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { RenderLayer } from '@/core/rendering/renderLayer'
import { RenderManager } from '@/core/rendering/renderManager'
import type { CanvasTouchAction } from '@/core/types/canvasTouchAction'
import { EventMediator } from '@/utils/eventMediator'

export type { CanvasTouchAction } from '@/core/types/canvasTouchAction'

export interface ComponentApi {
    readonly Component: RenderLayer<LayoutDesign>
    start?(): void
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

const CONTAINER_STATES = {
    IDLE: 'idle',
    INITIALIZING: 'initializing',
    READY: 'ready',
    DESTROYED: 'destroyed',
} as const

type ContainerState = (typeof CONTAINER_STATES)[keyof typeof CONTAINER_STATES]

const CONTAINER_TRANSITIONS: Record<ContainerState, readonly ContainerState[]> = {
    [CONTAINER_STATES.IDLE]: [CONTAINER_STATES.INITIALIZING],
    [CONTAINER_STATES.INITIALIZING]: [
        CONTAINER_STATES.READY,
        CONTAINER_STATES.DESTROYED,
    ],
    [CONTAINER_STATES.READY]: [CONTAINER_STATES.DESTROYED],
    [CONTAINER_STATES.DESTROYED]: [],
}

export abstract class ComponentContainer<TApi extends ComponentApi> {
    readonly eventMediator: EventMediator = new EventMediator()

    private observers: ObserverLifecycle[] = []
    private dispose: (() => void | Promise<void>) | null = null
    private renderManager: RenderManager | null = null
    private componentApi: TApi | null = null
    private htmlElement: HTMLElement | null = null
    private state: ContainerState = CONTAINER_STATES.IDLE
    private destroyRequested = false
    private destroyPromise: Promise<void> | null = null
    private destroyCompletion: Promise<void> | null = null
    private resolveDestroyCompletion: (() => void) | null = null
    private rejectDestroyCompletion: ((reason: Error) => void) | null = null

    async init(htmlElement: HTMLElement): Promise<void> {
        if (this.state !== CONTAINER_STATES.IDLE) {
            throw new Error(
                `ComponentContainer cannot be initialized from state "${this.state}"`,
            )
        }

        this.transitionTo(CONTAINER_STATES.INITIALIZING)
        this.htmlElement = htmlElement

        try {
            const renderManager = this.createRenderManager(htmlElement)
            this.renderManager = renderManager
            const componentApi = this.createComponentApi()
            this.componentApi = componentApi
            componentApi.start?.()
            await renderManager.init(componentApi.Component)

            if (this.destroyRequested) {
                await this.startDestroy()
                throw new ContainerDestroyedDuringInitError()
            }

            this.applyCanvasTouchAction()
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

            this.transitionTo(CONTAINER_STATES.READY)
        } catch (error) {
            const initError = error instanceof Error ? error : new Error(String(error))
            if (this.destroyPromise !== null) {
                throw initError
            }

            try {
                await this.startDestroy()
            } catch (cleanupError) {
                const cleanupFailure =
                    cleanupError instanceof Error
                        ? cleanupError
                        : new Error(String(cleanupError))
                throw new AggregateError(
                    [initError, cleanupFailure],
                    'ComponentContainer initialization failed and cleanup also failed',
                )
            }
            throw initError
        }
    }

    async destroy(): Promise<void> {
        if (this.state === CONTAINER_STATES.IDLE) {
            return
        }

        if (this.state === CONTAINER_STATES.DESTROYED) {
            return this.destroyPromise ?? Promise.resolve()
        }

        if (this.state === CONTAINER_STATES.INITIALIZING) {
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

    protected get isReady(): boolean {
        return this.state === CONTAINER_STATES.READY
    }

    private transitionTo(next: ContainerState): void {
        const allowedTransitions = CONTAINER_TRANSITIONS[this.state]
        if (!allowedTransitions.includes(next)) {
            throw new Error(
                `Invalid ComponentContainer transition: ${this.state} -> ${next}`,
            )
        }

        this.state = next
    }

    protected setCanvasTouchAction(action: CanvasTouchAction): void {
        const canvas = this.htmlElement?.querySelector('canvas') ?? null
        if (canvas === null) {
            throw new Error(
                'ComponentContainer expected the RenderManager to append a canvas',
            )
        }

        canvas.style.touchAction = action
    }

    protected createRenderManager(htmlElement: HTMLElement): RenderManager {
        return new RenderManager(htmlElement, this.eventMediator)
    }

    private async startDestroy(): Promise<void> {
        if (this.destroyPromise !== null) {
            return this.destroyPromise
        }

        this.transitionTo(CONTAINER_STATES.DESTROYED)
        this.destroyPromise = this.cleanup().then(
            () => this.resolveDestroy(),
            (error: Error) => {
                this.rejectDestroy(error)
                throw error
            },
        )

        return this.destroyPromise
    }

    private async cleanup(): Promise<void> {
        const observers = this.observers
        const dispose = this.dispose
        const componentApi = this.componentApi
        const renderManager = this.renderManager
        this.observers = []
        this.dispose = null
        this.componentApi = null
        this.renderManager = null
        this.htmlElement = null

        const failures: Error[] = []

        for (const observer of observers) {
            try {
                await observer.destroy()
            } catch (error) {
                failures.push(error instanceof Error ? error : new Error(String(error)))
            }
        }

        if (dispose !== null) {
            try {
                await dispose()
            } catch (error) {
                failures.push(error instanceof Error ? error : new Error(String(error)))
            }
        }

        if (componentApi !== null) {
            try {
                componentApi.Component.destroy()
            } catch (error) {
                failures.push(error instanceof Error ? error : new Error(String(error)))
            }
        }

        if (renderManager !== null) {
            try {
                await renderManager.destroy()
            } catch (error) {
                failures.push(error instanceof Error ? error : new Error(String(error)))
            }
        }

        this.eventMediator.clear()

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

    private rejectDestroy(error: Error): void {
        this.rejectDestroyCompletion?.(error)
        this.clearDestroyCompletion()
    }

    private clearDestroyCompletion(): void {
        this.destroyCompletion = null
        this.resolveDestroyCompletion = null
        this.rejectDestroyCompletion = null
    }

    private applyCanvasTouchAction(): void {
        const touchAction = this.canvasTouchAction
        if (touchAction !== undefined) {
            this.setCanvasTouchAction(touchAction)
        }
    }
}
