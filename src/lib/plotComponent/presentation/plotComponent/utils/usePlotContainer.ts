import type { ObserverErrorHandler } from '@/core/observer'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { PlotComponentContainer } from '@/plotComponent/container/plotComponentContainer'
import { onBeforeUnmount, type ShallowRef } from 'vue'

type UsePlotContainerOptions = {
    containerRef: ShallowRef<PlotComponentContainer | null>
    signalSourcesManager: SignalSourceManager
    workerCallback: () => Worker
    onError?: ObserverErrorHandler
}

export class PlotContainerInitError extends Error {
    readonly reason: Error | null

    constructor(message: string, reason: Error | null = null) {
        super(message)
        this.name = 'PlotContainerInitError'
        this.reason = reason
    }
}

export class PlotContainerNotCreatedError extends PlotContainerInitError {
    constructor() {
        super('Plot container was not created')
    }
}

export type PlotContainerInitResult =
    | { ok: true }
    | { ok: false; error: PlotContainerInitError }

export function usePlotContainer({
    containerRef,
    signalSourcesManager,
    workerCallback,
    onError,
}: UsePlotContainerOptions) {
    function createContainer(): PlotComponentContainer {
        const container = new PlotComponentContainer(
            signalSourcesManager,
            workerCallback,
            onError,
        )
        containerRef.value = container
        return container
    }

    async function initializeContainer(htmlElement: HTMLElement): Promise<PlotContainerInitResult> {
        const container = containerRef.value
        if (!container) {
            return { ok: false, error: new PlotContainerNotCreatedError() }
        }

        try {
            await container.init(htmlElement)
        } catch (error) {
            const reason = error instanceof Error ? error : new Error(String(error))
            containerRef.value = null
            try {
                await container.destroy()
            } catch (cleanupError) {
                const cleanupReason =
                    cleanupError instanceof Error
                        ? cleanupError
                        : new Error(String(cleanupError))
                return {
                    ok: false,
                    error: new PlotContainerInitError(
                        'Plot container initialization failed and cleanup also failed',
                        new AggregateError(
                            [reason, cleanupReason],
                            'Plot container initialization failed and cleanup also failed',
                        ),
                    ),
                }
            }
            return {
                ok: false,
                error: new PlotContainerInitError('Plot container failed to initialize', reason),
            }
        }

        if (containerRef.value !== container) {
            return { ok: false, error: new PlotContainerNotCreatedError() }
        }

        return { ok: true }
    }

    onBeforeUnmount(() => {
        const container = containerRef.value
        containerRef.value = null
        if (container) {
            void container.destroy().catch((error: Error) => {
                console.error('Failed to destroy plot container', error)
            })
        }
    })

    return {
        createContainer,
        initializeContainer,
    }
}
