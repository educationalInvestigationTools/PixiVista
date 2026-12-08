import { ContainerDestroyedDuringInitError } from '@/core/componentContainer'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { PlotComponentContainer } from '@/plotComponent/container/plotComponentContainer'
import { onBeforeUnmount, type ShallowRef } from 'vue'

type UsePlotContainerOptions = {
    containerRef: ShallowRef<PlotComponentContainer | null>
    signalSourcesManager: SignalSourceManager
    workerCallback: () => Worker
}

export function usePlotContainer({
    containerRef,
    signalSourcesManager,
    workerCallback,
}: UsePlotContainerOptions) {
    function createContainer(): PlotComponentContainer {
        const container = new PlotComponentContainer(signalSourcesManager, workerCallback)
        containerRef.value = container
        return container
    }

    async function initializeContainer(htmlElement: HTMLElement): Promise<boolean> {
        const container = containerRef.value
        if (!container) return false

        try {
            await container.init(htmlElement)
        } catch (error) {
            if (error instanceof ContainerDestroyedDuringInitError) {
                return false
            }
            throw error
        }

        return containerRef.value === container
    }

    onBeforeUnmount(() => {
        const container = containerRef.value
        containerRef.value = null
        if (container) {
            void container.destroy().catch((error) => {
                console.error('Failed to destroy plot container', error)
            })
        }
    })

    return {
        createContainer,
        initializeContainer,
    }
}
