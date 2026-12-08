import {
    AUTO_CANVAS_TOUCH_ACTION,
    PAN_Y_CANVAS_TOUCH_ACTION,
} from "@/core/types/canvasTouchAction"
import { isScaledViewport } from "@/plotComponent/presentation/plotComponent/utils/isScaledViewport"
import { onBeforeUnmount, watch, type Ref } from "vue"

export function useViewportTouchAction(
    htmlElementRef: Ref<HTMLElement | null>,
) {

    function handleViewportResize() {
        if (!window.visualViewport || !htmlElementRef.value) return
        const container = htmlElementRef.value
        const target = container.querySelector('canvas')
        if (!target) return
        target.style.touchAction = isScaledViewport()
            ? AUTO_CANVAS_TOUCH_ACTION
            : PAN_Y_CANVAS_TOUCH_ACTION
    }

    if (typeof window !== "undefined" && window.visualViewport) {
        window.visualViewport.addEventListener("resize", handleViewportResize)
    }

    watch(htmlElementRef, (newElement) => {
        if (newElement) {
            handleViewportResize()
        }
    }, { immediate: true })

    onBeforeUnmount(() => {
        if (typeof window !== "undefined" && window.visualViewport) {
            window.visualViewport.removeEventListener("resize", handleViewportResize)
        }
    })
}
