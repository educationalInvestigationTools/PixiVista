import { useFloating, offset, flip, shift, autoUpdate, type Placement } from '@floating-ui/vue'
import type { Ref } from 'vue'

export type UseFloatingPositionOptions = {
    placement?: Placement
    offsetValue?: number
    shiftPadding?: number
}

export function useFloatingPosition(
    referenceRef: Ref<HTMLElement | null>,
    floatingRef: Ref<HTMLElement | null>,
    options: UseFloatingPositionOptions = {},
) {
    const { floatingStyles } = useFloating(referenceRef, floatingRef, {
        placement: options.placement ?? 'bottom-start',
        whileElementsMounted: autoUpdate,
        middleware: [
            offset(options.offsetValue ?? 6),
            flip(),
            shift({ padding: options.shiftPadding ?? 0 }),
        ],
    })

    return floatingStyles
}
