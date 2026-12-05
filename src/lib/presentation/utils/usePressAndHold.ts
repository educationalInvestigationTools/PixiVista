import { onBeforeUnmount, ref, type Ref } from 'vue'
import { useExclusivePointerDrag } from './useExclusivePointerDrag'

export const DEFAULT_PRESS_AND_HOLD_DELAY_MS = 300
export const DEFAULT_PRESS_AND_HOLD_INTERVAL_MS = 60

export type PressAndHoldOptions = {
    onPress: () => void
    delayMs?: number
    intervalMs?: number
}

export type PressAndHold = {
    targetRef: Ref<HTMLElement | null>
    handlePointerDown: (event: PointerEvent) => void
}

export function usePressAndHold(options: PressAndHoldOptions): PressAndHold {
    const targetRef = ref<HTMLElement | null>(null)
    const delayMs = options.delayMs ?? DEFAULT_PRESS_AND_HOLD_DELAY_MS
    const intervalMs = options.intervalMs ?? DEFAULT_PRESS_AND_HOLD_INTERVAL_MS

    let holdTimeout: number | null = null
    let holdInterval: number | null = null

    function stop() {
        if (holdTimeout !== null) {
            window.clearTimeout(holdTimeout)
            holdTimeout = null
        }

        if (holdInterval !== null) {
            window.clearInterval(holdInterval)
            holdInterval = null
        }
    }

    function start() {
        stop()
        options.onPress()

        holdTimeout = window.setTimeout(() => {
            holdInterval = window.setInterval(options.onPress, intervalMs)
        }, delayMs)
    }

    const { handlePointerDown } = useExclusivePointerDrag(targetRef, {
        onStart: () => {
            targetRef.value?.focus({ preventScroll: true })
            start()
        },
        onMove: () => undefined,
        onEnd: stop,
    })

    onBeforeUnmount(stop)

    return {
        targetRef,
        handlePointerDown,
    }
}
