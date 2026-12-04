import { onBeforeUnmount, type Ref } from 'vue'
import {
    clampAnchorFraction,
    normalizeWheelDelta,
    wheelZoomFactor,
} from '@/plotComponent/presentation/plotComponent/utils/viewPortZoom'
import { isZoomWheelGesture } from '@/plotComponent/presentation/plotComponent/utils/zoomModifiers'

export function useWheelForZoom(
    htmlContainerRef: Ref<HTMLDivElement | null>,
    onZoom: (factor: number, anchorFraction: number) => void,
) {
    const wheelListenerOptions: AddEventListenerOptions = { passive: false }
    const container = htmlContainerRef.value

    if (!container) {
        return
    }

    const handleCanvasWheel = (event: WheelEvent) => {
        if (!isZoomWheelGesture(event)) {
            return
        }

        const rect = container.getBoundingClientRect()
        if (rect.width <= 0) {
            return
        }

        const factor = wheelZoomFactor(
            normalizeWheelDelta(event.deltaY, event.deltaMode, rect.height),
        )
        if (factor === null) {
            return
        }

        const anchorFraction = clampAnchorFraction((event.clientX - rect.left) / rect.width)

        event.preventDefault()
        onZoom(factor, anchorFraction)
    }

    container.addEventListener('wheel', handleCanvasWheel, wheelListenerOptions)

    onBeforeUnmount(() => {
        container.removeEventListener('wheel', handleCanvasWheel, wheelListenerOptions)
    })
}
