import type { ComponentApi, ComponentContainer } from '@/core/componentContainer'
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

export type DebugContainerFactory<
    TApi extends ComponentApi,
    TContainer extends ComponentContainer<TApi>,
> = () => TContainer

export function formatDebugInitError(error: Error): string {
    return `Unable to initialize the debug view: ${error.message}`
}

export function useDebugContainer<
    TApi extends ComponentApi,
    TContainer extends ComponentContainer<TApi>,
>(
    createContainer: DebugContainerFactory<TApi, TContainer>,
    onReady?: (container: TContainer) => void,
) {
    const htmlContainerRef = ref<HTMLDivElement | null>(null)
    const containerRef = shallowRef<TContainer | null>(null)
    const initError = ref('')

    onMounted(async () => {
        const element = htmlContainerRef.value
        if (!element) {
            return
        }

        const container = createContainer()
        containerRef.value = container

        try {
            await container.init(element)
        } catch (error) {
            const failure = error instanceof Error ? error : new Error(String(error))
            containerRef.value = null
            initError.value = formatDebugInitError(failure)
            console.error('Failed to initialize the debug container', failure)
            try {
                await container.destroy()
            } catch (cleanupError) {
                const cleanupFailure =
                    cleanupError instanceof Error
                        ? cleanupError
                        : new Error(String(cleanupError))
                console.error(
                    'Failed to destroy the debug container after init failure',
                    cleanupFailure,
                )
            }
            return
        }

        if (containerRef.value !== container) {
            return
        }

        onReady?.(container)
    })

    onBeforeUnmount(() => {
        const container = containerRef.value
        containerRef.value = null
        if (container) {
            void container.destroy().catch((error: Error) => {
                console.error('Failed to destroy the debug container', error)
            })
        }
    })

    return {
        htmlContainerRef,
        containerRef,
        initError,
    }
}
