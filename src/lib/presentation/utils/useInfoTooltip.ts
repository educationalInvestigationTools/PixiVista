import { computed, ref } from 'vue'
import { useExclusivePopover } from './useExclusivePopover'
import { useFloatingPosition } from './useFloatingPosition'
import { useHoverFocus } from './useHoverFocus'

export const INFO_TOOLTIP_TRIGGER_ATTRIBUTE = 'data-info-tooltip-trigger'

const HOVER_FOCUS_SELECTOR = `[${INFO_TOOLTIP_TRIGGER_ATTRIBUTE}]`

let nextTooltipId = 0

export function useInfoTooltip() {
    const triggerRef = ref<HTMLElement | null>(null)
    const tooltipRef = ref<HTMLElement | null>(null)
    const tooltipId = `setting-info-tooltip-${nextTooltipId}`
    nextTooltipId += 1

    const { isOpen, toggle } = useExclusivePopover({
        triggerRef,
        contentRef: tooltipRef,
    })

    const {
        isHovered,
        handlePointerDown,
        handlePointerEnter,
        handlePointerLeave,
        handleBlur,
    } = useHoverFocus({
        triggerRef,
        selector: HOVER_FOCUS_SELECTOR,
    })

    const floatingStyles = useFloatingPosition(triggerRef, tooltipRef, {
        shiftPadding: 8,
    })

    const isHighlighted = computed(() => isHovered.value || isOpen.value)

    return {
        triggerRef,
        tooltipRef,
        tooltipId,
        isOpen,
        isHighlighted,
        floatingStyles,
        toggle,
        handlePointerDown,
        handlePointerEnter,
        handlePointerLeave,
        handleBlur,
    }
}
