<script setup lang="ts">
import EditableTimeReadoutClockEditor from '@/presentation/sliderComponent/editableTimeReadout/EditableTimeReadoutClockEditor.vue'
import EditableTimeReadoutDisplay from '@/presentation/sliderComponent/editableTimeReadout/EditableTimeReadoutDisplay.vue'
import EditableTimeReadoutErrorHint from '@/presentation/sliderComponent/editableTimeReadout/EditableTimeReadoutErrorHint.vue'
import EditableTimeReadoutNumberEditor from '@/presentation/sliderComponent/editableTimeReadout/EditableTimeReadoutNumberEditor.vue'
import {
    COMMIT_STATUS,
    useTimeEditing,
} from '@/presentation/sliderComponent/editableTimeReadout/useTimeEditing'
import { formatTimeValue, type TimeFormat } from '@/utils/timeFormatters'
import { computed, nextTick, ref } from 'vue'

const props = defineProps<{
    label: string
    valueSeconds: number
    format: TimeFormat
}>()

const emit = defineEmits<{
    (e: 'commit', seconds: number): void
}>()

const rootRef = ref<HTMLElement | null>(null)
const displayRef = ref<InstanceType<typeof EditableTimeReadoutDisplay> | null>(null)
const errorMessage = ref<string | null>(null)
const isHintOpen = ref(false)
const hintSession = ref(0)

const {
    isEditing,
    numberUnit,
    numberText,
    clockUnits,
    clockTexts,
    beginEdit: beginEditing,
    cancelEdit: cancelEditing,
    commitEdit,
    updateNumberText,
    updateClockText,
    stepNumber,
    stepClock,
} = useTimeEditing({
    getFormat: () => props.format,
    getValueSeconds: () => props.valueSeconds,
})

const displayValue = computed(() => formatTimeValue(props.valueSeconds, props.format))
const hasError = computed(() => errorMessage.value !== null)

function beginEdit() {
    clearError()
    beginEditing()
}

function cancelEdit() {
    cancelEditing()
    nextTick(() => displayRef.value?.focusReadout())
}

function handleCommit(restoreFocus: boolean) {
    const result = commitEdit()

    if (result.status === COMMIT_STATUS.invalid) {
        errorMessage.value = result.message
        nextTick(() => displayRef.value?.focusError())
        return
    }

    if (result.status === COMMIT_STATUS.changed) emit('commit', result.seconds)
    if (restoreFocus) nextTick(() => displayRef.value?.focusReadout())
}

function openHint() {
    if (errorMessage.value === null) return
    isHintOpen.value = true
    hintSession.value += 1
}

function closeHint() {
    const display = displayRef.value
    const restoreFocus = display !== null && display.isErrorFocused()
    clearError()
    if (restoreFocus) nextTick(() => displayRef.value?.focusReadout())
}

function clearError() {
    isHintOpen.value = false
    errorMessage.value = null
}
</script>

<template>
    <span ref="rootRef" class="editable-time" :class="{ 'editable-time--editing': isEditing }">
        <EditableTimeReadoutDisplay
            v-if="!isEditing"
            ref="displayRef"
            :label="props.label"
            :display-value="displayValue"
            :has-error="hasError"
            :is-hint-open="isHintOpen"
            @begin-edit="beginEdit"
            @open-hint="openHint"
        />

        <EditableTimeReadoutNumberEditor
            v-else-if="numberUnit !== null"
            :label="props.label"
            :unit="numberUnit"
            :text="numberText"
            @update:text="updateNumberText"
            @commit="handleCommit"
            @cancel="cancelEdit"
            @step="stepNumber"
        />

        <EditableTimeReadoutClockEditor
            v-else
            :label="props.label"
            :units="clockUnits"
            :texts="clockTexts"
            @update:text="updateClockText"
            @commit="handleCommit"
            @cancel="cancelEdit"
            @step="stepClock"
        />

        <EditableTimeReadoutErrorHint
            v-if="isHintOpen && errorMessage !== null"
            :key="hintSession"
            :anchor="rootRef"
            :message="errorMessage"
            @close="closeHint"
        />
    </span>
</template>

<style scoped>
.editable-time {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    max-width: 100%;
    min-width: 0;
}

.editable-time--editing {
    width: 100%;
}
</style>
