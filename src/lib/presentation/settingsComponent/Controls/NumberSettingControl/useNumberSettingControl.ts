import { computed, ref, watch } from 'vue'
import { useExclusivePointerDrag } from '@/presentation/utils/useExclusivePointerDrag'
import { clamp, computeStepSize, roundToPrecision, snapToStep } from './utils'

export type NumberSettingControlOptions = {
    value: () => number
    label: () => string
    min: () => number
    max: () => number
    format: () => ((value: number) => string) | undefined
    onUpdate: (value: number) => void
}

const DRAG_ACTIVATION_THRESHOLD_PX = 8
const PAGE_STEP_MULTIPLIER = 10

export function useNumberSettingControl(options: NumberSettingControlOptions) {
    const sliderRef = ref<HTMLElement | null>(null)
    const currentValue = ref(options.value())

    watch(
        options.value,
        (value) => {
            currentValue.value = value
        },
        { flush: 'sync' },
    )

    const stepSize = computed(() => computeStepSize(options.min(), options.max()))

    function commitValue(value: number) {
        const next = clamp(roundToPrecision(value), options.min(), options.max())
        if (next === currentValue.value) return

        currentValue.value = next
        options.onUpdate(next)
    }

    function adjustValue(direction: number) {
        const step = stepSize.value
        if (step === 0) return

        commitValue(currentValue.value + step * direction)
    }

    const displayValue = computed(() => {
        const format = options.format()
        return format ? format(currentValue.value) : currentValue.value.toFixed(2)
    })

    const fillPercent = computed(() => {
        const min = options.min()
        const max = options.max()
        const range = max - min
        if (range === 0) return 0

        return clamp(((currentValue.value - min) / range) * 100, 0, 100)
    })

    const ariaLabel = computed(() => options.label() || 'Value')

    let dragStartX = 0
    let dragStartValue = 0
    let dragActivated = false

    function valueFromDragDelta(clientX: number) {
        const slider = sliderRef.value
        if (!slider) return

        const rect = slider.getBoundingClientRect()
        if (rect.width <= 0) return

        const min = options.min()
        const max = options.max()
        const delta = ((clientX - dragStartX) / rect.width) * (max - min)
        commitValue(snapToStep(dragStartValue + delta, min, max, stepSize.value))
    }

    const { handlePointerDown } = useExclusivePointerDrag(sliderRef, {
        onStart: (clientX) => {
            dragStartX = clientX
            dragStartValue = currentValue.value
            dragActivated = false
            sliderRef.value?.focus({ preventScroll: true })
        },
        onMove: (clientX) => {
            if (!dragActivated) {
                if (Math.abs(clientX - dragStartX) < DRAG_ACTIVATION_THRESHOLD_PX) return
                dragActivated = true
            }

            valueFromDragDelta(clientX)
        },
        onEnd: () => {
            dragActivated = false
        },
    })

    function handleKeydown(event: KeyboardEvent) {
        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowUp':
                event.preventDefault()
                adjustValue(1)
                return
            case 'ArrowLeft':
            case 'ArrowDown':
                event.preventDefault()
                adjustValue(-1)
                return
            case 'PageUp':
                event.preventDefault()
                adjustValue(PAGE_STEP_MULTIPLIER)
                return
            case 'PageDown':
                event.preventDefault()
                adjustValue(-PAGE_STEP_MULTIPLIER)
                return
            case 'Home':
                event.preventDefault()
                commitValue(options.min())
                return
            case 'End':
                event.preventDefault()
                commitValue(options.max())
                return
            default:
                return
        }
    }

    return {
        sliderRef,
        currentValue,
        displayValue,
        fillPercent,
        ariaLabel,
        adjustValue,
        handlePointerDown,
        handleKeydown,
    }
}
