import { ref, type Ref } from 'vue'

export type UseHoverFocusOptions = {
    triggerRef: Ref<HTMLElement | null>
    selector: string
}

export function useHoverFocus(options: UseHoverFocusOptions) {
    const isHovered = ref(false)
    let focusCameFromPointer = false

    function handlePointerDown(event: PointerEvent) {
        if (event.pointerType === 'touch') return
        focusCameFromPointer = true
    }

    function handlePointerEnter(event: PointerEvent) {
        if (event.pointerType === 'touch') return

        isHovered.value = true

        const activeElement = document.activeElement
        const focusIsIdle = activeElement === null || activeElement === document.body
        const focusIsPopoverTrigger =
            activeElement instanceof Element && activeElement.matches(options.selector)

        if ((focusIsIdle || focusIsPopoverTrigger) && activeElement !== options.triggerRef.value) {
            options.triggerRef.value?.focus({ preventScroll: true })
            focusCameFromPointer = true
        }
    }

    function handlePointerLeave(event: PointerEvent) {
        if (event.pointerType === 'touch') return
        isHovered.value = false

        if (!focusCameFromPointer) return

        focusCameFromPointer = false
        options.triggerRef.value?.blur()
    }

    function handleBlur() {
        focusCameFromPointer = false
    }

    return {
        isHovered,
        handlePointerDown,
        handlePointerEnter,
        handlePointerLeave,
        handleBlur,
    }
}
