import { onBeforeUnmount } from 'vue'
import { isScaledViewport } from '@/plotComponent/presentation/plotComponent/utils/isScaledViewport'

export type ViewportScaleChangeHandler = (isScaled: boolean) => void

export function useViewportTouchAction(onScaleChanged: ViewportScaleChangeHandler) {
    function applyCurrentViewportScale() {
        onScaleChanged(isScaledViewport())
    }

    function handleViewportResize() {
        applyCurrentViewportScale()
    }

    if (typeof window !== 'undefined' && window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleViewportResize)
    }

    onBeforeUnmount(() => {
        if (typeof window !== 'undefined' && window.visualViewport) {
            window.visualViewport.removeEventListener('resize', handleViewportResize)
        }
    })

    return {
        applyCurrentViewportScale,
    }
}
