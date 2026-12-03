<script setup lang="ts">
import { CLOCK_SEGMENT_DIGITS, TIME_UNIT, type TimeUnit } from '@/utils/timeFormatters'
import { onMounted, ref, type ComponentPublicInstance } from 'vue'

const props = defineProps<{
    label: string
    units: readonly TimeUnit[]
    texts: readonly string[]
}>()

const emit = defineEmits<{
    (e: 'update:text', index: number, text: string): void
    (e: 'commit', restoreFocus: boolean): void
    (e: 'cancel'): void
    (e: 'step', index: number, direction: number): void
}>()

const clockGroupRef = ref<HTMLElement | null>(null)
const clockInputRefs = ref<HTMLInputElement[]>([])

onMounted(() => {
    const input = clockInputRefs.value[0]
    if (input === undefined) {
        throw new Error('Expected the first clock input to be mounted')
    }
    input.focus()
    input.select()
})

function setClockInputRef(element: Element | ComponentPublicInstance | null, index: number) {
    if (element instanceof HTMLInputElement) clockInputRefs.value[index] = element
}

function clockInputGrow(unit: TimeUnit): number {
    if (unit === TIME_UNIT.hours) return Math.max(CLOCK_SEGMENT_DIGITS[unit], 2)
    return CLOCK_SEGMENT_DIGITS[unit]
}

function updateClockText(index: number, event: Event) {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) {
        throw new Error(`Expected an input target, received ${String(target)}`)
    }
    emit('update:text', index, target.value)
}

function focusClockInput(index: number) {
    const input = clockInputRefs.value[index]
    if (input === undefined) return
    input.focus()
    input.select()
}

function adjustClockFromWheel(event: WheelEvent) {
    if (event.deltaY === 0) return

    const target = event.target
    let index = -1
    if (target instanceof HTMLInputElement) {
        index = clockInputRefs.value.indexOf(target)
    }
    if (index === -1) {
        const activeElement = clockGroupRef.value?.ownerDocument.activeElement
        index = clockInputRefs.value.findIndex((input) => input === activeElement)
    }
    if (index === -1) return

    emit('step', index, event.deltaY < 0 ? 1 : -1)
}

function handleClockFocusOut(event: FocusEvent) {
    const group = clockGroupRef.value
    const nextTarget = event.relatedTarget
    if (group !== null && nextTarget instanceof Node && group.contains(nextTarget)) return
    emit('commit', false)
}
</script>

<template>
    <span
        ref="clockGroupRef"
        class="editable-time__clock-group"
        @focusout="handleClockFocusOut"
        @wheel.prevent="adjustClockFromWheel"
    >
        <template v-for="(unit, index) in props.units" :key="unit">
            <span v-if="index > 0" class="editable-time__separator" aria-hidden="true">:</span>
            <input
                :ref="(element) => setClockInputRef(element, index)"
                class="editable-time__input editable-time__input--clock"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                spellcheck="false"
                :style="{ flexGrow: clockInputGrow(unit) }"
                :value="props.texts[index] ?? ''"
                :aria-label="`${props.label} ${unit}`"
                @input="updateClockText(index, $event)"
                @keydown.enter.prevent="emit('commit', true)"
                @keydown.esc.prevent="emit('cancel')"
                @keydown.up.prevent="emit('step', index, 1)"
                @keydown.down.prevent="emit('step', index, -1)"
                @keydown.left.prevent="focusClockInput(index - 1)"
                @keydown.right.prevent="focusClockInput(index + 1)"
            />
        </template>
    </span>
</template>

<style scoped>
.editable-time__clock-group {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    gap: 1px;
    min-width: 0;
}

.editable-time__input {
    min-width: 0;
    padding: 0 1px;
    border: none;
    outline: none;
    background: var(--ui-panel-bg);
    color: var(--ui-text-primary);
    font-family: var(--ui-font-mono);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: center;
}

.editable-time__input--clock {
    flex: 0 0 0;
    padding: 0;
    font-size: 11px;
}

.editable-time__separator {
    flex: 0 0 auto;
    color: var(--ui-text-muted);
    font-family: var(--ui-font-mono);
    font-size: 11px;
}
</style>
