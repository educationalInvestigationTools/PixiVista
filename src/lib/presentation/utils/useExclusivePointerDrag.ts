import { onBeforeUnmount, ref, type Ref } from "vue";
import { acquirePageSelectionLock, releasePageSelectionLock } from "./pageSelectionLock";

export type ExclusivePointerDragOptions = {
    onStart?: (clientX: number) => void
    onMove: (clientX: number) => void
    onEnd?: () => void
}

export type ExclusivePointerDrag = {
    isDragging: Readonly<Ref<boolean>>
    handlePointerDown: (event: PointerEvent) => void
}

const PRIMARY_BUTTON = 0

const POINTER_EVENT_TYPE = {
    down: 'pointerdown',
    move: 'pointermove',
    up: 'pointerup',
    cancel: 'pointercancel',
} as const

const TOUCH_EVENT_TYPE = {
    start: 'touchstart',
    move: 'touchmove',
    end: 'touchend',
    cancel: 'touchcancel',
} as const

const BLOCKED_POINTER_EVENT_TYPES = [
    POINTER_EVENT_TYPE.down,
    POINTER_EVENT_TYPE.move,
    POINTER_EVENT_TYPE.up,
    POINTER_EVENT_TYPE.cancel,
] as const

const BLOCKED_TOUCH_EVENT_TYPES = [
    TOUCH_EVENT_TYPE.start,
    TOUCH_EVENT_TYPE.move,
    TOUCH_EVENT_TYPE.end,
    TOUCH_EVENT_TYPE.cancel,
] as const

export function useExclusivePointerDrag(
    targetRef: Ref<HTMLElement | null>,
    options: ExclusivePointerDragOptions,
): ExclusivePointerDrag {
    const isDragging = ref(false)
    const cleanups: Array<() => void> = []
    let activePointerId: number | null = null

    function listenToWindow<Type extends keyof WindowEventMap>(
        type: Type,
        listener: (event: WindowEventMap[Type]) => void,
        options: AddEventListenerOptions = {},
    ) {
        window.addEventListener(type, listener, options)
        cleanups.push(() => window.removeEventListener(type, listener, options))
    }

    function runCleanups() {
        for (const cleanup of cleanups.splice(0)) cleanup()
    }

    function isActivePointer(event: PointerEvent): boolean {
        return event.pointerId === activePointerId
    }

    function handlePointerMove(event: PointerEvent) {
        if (!isActivePointer(event)) return
        options.onMove(event.clientX)
    }

    function handlePointerEnd(event: PointerEvent) {
        if (!isActivePointer(event)) return
        stopDrag()
    }

    function handleLostPointerCapture(event: PointerEvent) {
        if (!isActivePointer(event)) return
        stopDrag()
    }

    function preventContextMenu(event: PointerEvent) {
        event.preventDefault()
    }

    function blockOtherPointers(event: PointerEvent) {
        if (isActivePointer(event)) return
        event.preventDefault()
        event.stopImmediatePropagation()
    }

    function blockPageClick(event: MouseEvent) {
        event.preventDefault()
        event.stopImmediatePropagation()
    }

    function isWithinDragTarget(node: EventTarget | null): boolean {
        const target = targetRef.value
        return target !== null && node instanceof Node && target.contains(node)
    }

    function blockOtherTouches(event: TouchEvent) {
        if (isWithinDragTarget(event.target)) return
        event.preventDefault()
        event.stopImmediatePropagation()
    }

    function stopDrag() {
        if (activePointerId === null) return

        const target = targetRef.value
        const pointerId = activePointerId
        activePointerId = null

        runCleanups()

        if (target?.hasPointerCapture(pointerId)) {
            target.releasePointerCapture(pointerId)
        }

        releasePageSelectionLock()
        isDragging.value = false
        options.onEnd?.()
    }

    function handlePointerDown(event: PointerEvent) {
        if (activePointerId !== null) return
        if (!event.isPrimary || event.button !== PRIMARY_BUTTON) return

        const target = targetRef.value
        if (!target) {
            throw new Error('handlePointerDown() requires a mounted target element')
        }

        event.preventDefault()
        target.setPointerCapture(event.pointerId)

        activePointerId = event.pointerId
        isDragging.value = true
        acquirePageSelectionLock()

        listenToWindow(POINTER_EVENT_TYPE.move, handlePointerMove)
        listenToWindow(POINTER_EVENT_TYPE.up, handlePointerEnd)
        listenToWindow(POINTER_EVENT_TYPE.cancel, handlePointerEnd)
        listenToWindow('lostpointercapture', handleLostPointerCapture)
        listenToWindow('contextmenu', preventContextMenu, { capture: true })
        listenToWindow('blur', stopDrag)

        for (const type of BLOCKED_POINTER_EVENT_TYPES) {
            listenToWindow(type, blockOtherPointers, { capture: true })
        }
        for (const type of BLOCKED_TOUCH_EVENT_TYPES) {
            listenToWindow(type, blockOtherTouches, { capture: true, passive: false })
        }
        listenToWindow('click', blockPageClick, { capture: true })

        options.onStart?.(event.clientX)
    }

    onBeforeUnmount(stopDrag)

    return {
        isDragging,
        handlePointerDown,
    }
}
