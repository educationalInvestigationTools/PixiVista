import type { ViewPort } from '@/plotComponent/application/types/viewPort'
import { isScaledViewport } from '@/plotComponent/presentation/plotComponent/utils/isScaledViewport'
import { useViewPortDrag } from '@/plotComponent/presentation/plotComponent/utils/useHorizontalScrolling'
import { useKeysForViewPort } from '@/plotComponent/presentation/plotComponent/utils/useKeysForViewPort'
import { usePinchForZoom } from '@/plotComponent/presentation/plotComponent/utils/usePinchForZoom'
import { useViewportTouchAction } from '@/plotComponent/presentation/plotComponent/utils/useViewportTouchAction'
import { useWheelForZoom } from '@/plotComponent/presentation/plotComponent/utils/useWheelForZoom'
import { onBeforeUnmount, type Ref } from 'vue'

type PlotInteractionCallback = (value: number) => void | Promise<void>

type UsePlotInteractionsOptions = {
    htmlContainerRef: Ref<HTMLDivElement | null>
    viewPortRef: Ref<ViewPort>
    onPan: PlotInteractionCallback
    onZoomAt: (factor: number, anchorFraction: number) => void | Promise<void>
    onZoomByFactor: PlotInteractionCallback
    onPanByFraction: PlotInteractionCallback
    onViewportScaleChange: (isScaled: boolean) => void
}

export function usePlotInteractions({
    htmlContainerRef,
    viewPortRef,
    onPan,
    onZoomAt,
    onZoomByFactor,
    onPanByFraction,
    onViewportScaleChange,
}: UsePlotInteractionsOptions) {
    const touchStartAbort = new AbortController()
    const { applyCurrentViewportScale } = useViewportTouchAction(onViewportScaleChange)

    function handleTouchStart(event: TouchEvent) {
        if (event.touches.length > 1 && !isScaledViewport()) {
            event.preventDefault()
        }
    }

    function bindInteractions() {
        const element = htmlContainerRef.value
        if (!element) return

        element.addEventListener('touchstart', handleTouchStart, {
            passive: false,
            signal: touchStartAbort.signal,
        })

        useWheelForZoom(htmlContainerRef, (factor, anchorFraction) => {
            void onZoomAt(factor, anchorFraction)
        })

        usePinchForZoom(htmlContainerRef, (zoomFactor) => {
            void onZoomByFactor(zoomFactor)
        })

        useKeysForViewPort(
            htmlContainerRef,
            (down: boolean) => {
                void onZoomByFactor(down ? 0.9 : 1.1)
            },
            (left: boolean) => {
                void onPanByFraction(left ? -0.1 : 0.1)
            },
        )

        useViewPortDrag(
            htmlContainerRef,
            (nextSeconds) => {
                void onPan(nextSeconds)
            },
            () => viewPortRef.value.startSeconds,
            () => viewPortRef.value.lengthSeconds,
        )
    }

    onBeforeUnmount(() => {
        touchStartAbort.abort()
    })

    return {
        bindInteractions,
        applyCurrentViewportScale,
    }
}
