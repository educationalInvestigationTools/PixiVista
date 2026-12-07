import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'

let nextPopoverToken = 0
const openPopoverToken = ref<number | null>(null)

const POINTER_DOWN_OPTIONS: AddEventListenerOptions = { capture: true }
const SCROLL_OPTIONS: AddEventListenerOptions = { capture: true, passive: true }

export type UseExclusivePopoverOptions = {
    triggerRef: Ref<HTMLElement | null>
    contentRef: Ref<HTMLElement | null>
}

export function useExclusivePopover(options: UseExclusivePopoverOptions) {
    const token = nextPopoverToken
    nextPopoverToken += 1

    const isOpen = computed(() => openPopoverToken.value === token)

    function isEventInside(event: Event) {
        const path = event.composedPath()
        return [options.triggerRef.value, options.contentRef.value].some(
            (target) => target !== null && path.includes(target),
        )
    }

    function toggle() {
        openPopoverToken.value = isOpen.value ? null : token
    }

    function close() {
        if (!isOpen.value) return
        openPopoverToken.value = null
    }

    function handlePointerDown(event: PointerEvent) {
        if (isEventInside(event)) return
        close()
    }

    function handleKeydown(event: KeyboardEvent) {
        if (event.key === 'Escape') close()
    }

    function handleScroll() {
        close()
    }

    function addDismissListeners() {
        window.addEventListener('pointerdown', handlePointerDown, POINTER_DOWN_OPTIONS)
        window.addEventListener('keydown', handleKeydown)
        window.addEventListener('scroll', handleScroll, SCROLL_OPTIONS)
    }

    function removeDismissListeners() {
        window.removeEventListener('pointerdown', handlePointerDown, POINTER_DOWN_OPTIONS)
        window.removeEventListener('keydown', handleKeydown)
        window.removeEventListener('scroll', handleScroll, SCROLL_OPTIONS)
    }

    watch(isOpen, (open) => {
        if (open) {
            addDismissListeners()
        } else {
            removeDismissListeners()
        }
    }, { flush: 'sync' })

    onBeforeUnmount(() => {
        removeDismissListeners()
        close()
    })

    return {
        isOpen,
        toggle,
        close,
    }
}
