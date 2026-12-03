<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
    label: string
    displayValue: string
    hasError: boolean
    isHintOpen: boolean
}>()

const emit = defineEmits<{
    (e: 'begin-edit'): void
    (e: 'open-hint'): void
}>()

const readoutButtonRef = ref<HTMLButtonElement | null>(null)
const errorButtonRef = ref<HTMLButtonElement | null>(null)

function focusReadout() {
    const button = readoutButtonRef.value
    if (button === null) {
        throw new Error('Expected the readout button to be mounted')
    }

    const { activeElement, body } = button.ownerDocument
    if (activeElement === body) button.focus()
}

function focusError() {
    const button = errorButtonRef.value
    if (button === null) {
        throw new Error('Expected the error button to be mounted')
    }
    button.focus()
}

function isErrorFocused(): boolean {
    const button = errorButtonRef.value
    return button !== null && button.ownerDocument.activeElement === button
}

defineExpose({ focusReadout, focusError, isErrorFocused })
</script>

<template>
    <button
        ref="readoutButtonRef"
        class="editable-time__readout"
        :class="{ 'editable-time__readout--error': props.hasError }"
        type="button"
        :title="`Edit ${props.label}`"
        :aria-label="`Edit ${props.label}, current value ${props.displayValue}`"
        @click="emit('begin-edit')"
    >
        {{ props.displayValue }}
    </button>
    <button
        v-if="props.hasError"
        ref="errorButtonRef"
        class="editable-time__error"
        type="button"
        :aria-label="`Show why the ${props.label} value was rejected`"
        :aria-expanded="props.isHintOpen"
        @click="emit('open-hint')"
    >
        !
    </button>
</template>

<style scoped>
.editable-time__readout {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: text;
}

.editable-time__readout:hover {
    background: var(--ui-hover-bg);
}

.editable-time__readout:focus-visible {
    background: var(--ui-hover-bg);
    outline: none;
}

.editable-time__readout--error {
    color: var(--ui-error-color);
}

.editable-time__error {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    padding: 0;
    border: 1px solid var(--ui-error-color);
    border-radius: 50%;
    background: transparent;
    color: var(--ui-error-color);
    font-family: var(--ui-font);
    font-size: 9px;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
}

.editable-time__error:hover {
    background: var(--ui-error-color);
    color: var(--ui-panel-bg);
}

.editable-time__error:focus-visible {
    outline: 1px solid var(--ui-error-color);
    outline-offset: 1px;
}
</style>
