<script setup lang="ts">
import type { TimeUnit } from '@/utils/timeFormatters'
import { onMounted, ref } from 'vue'

const props = defineProps<{
    label: string
    unit: TimeUnit
    text: string
}>()

const emit = defineEmits<{
    (e: 'update:text', text: string): void
    (e: 'commit', restoreFocus: boolean): void
    (e: 'cancel'): void
    (e: 'step', direction: number): void
}>()

const numberInputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
    const input = numberInputRef.value
    if (input === null) {
        throw new Error('Expected the number input to be mounted')
    }
    input.focus()
    input.select()
})

function updateText(event: Event) {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) {
        throw new Error(`Expected an input target, received ${String(target)}`)
    }
    emit('update:text', target.value)
}

function adjustFromWheel(event: WheelEvent) {
    if (event.deltaY === 0) return
    emit('step', event.deltaY < 0 ? 1 : -1)
}
</script>

<template>
    <span class="editable-time__number-group" @wheel.prevent="adjustFromWheel">
        <input
            ref="numberInputRef"
            class="editable-time__input"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            :value="props.text"
            :aria-label="`${props.label} value in ${props.unit}`"
            @input="updateText"
            @keydown.enter.prevent="emit('commit', true)"
            @keydown.esc.prevent="emit('cancel')"
            @keydown.up.prevent="emit('step', 1)"
            @keydown.down.prevent="emit('step', -1)"
            @blur="emit('commit', false)"
        />
        <span class="editable-time__unit">{{ props.unit }}</span>
    </span>
</template>

<style scoped>
.editable-time__number-group {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    gap: 2px;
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

.editable-time__number-group .editable-time__input {
    flex: 1 1 0;
    width: 0;
}

.editable-time__unit {
    flex: 0 0 auto;
    color: var(--ui-text-muted);
    font-size: 11px;
}
</style>
