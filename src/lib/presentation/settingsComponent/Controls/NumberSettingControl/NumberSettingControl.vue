<script setup lang="ts">
import SettingRow from '@/presentation/settingsComponent/SettingRow.vue';
import TouchableButton from '@/presentation/settingsComponent/Controls/NumberSettingControl/touchableButton/TouchableButton.vue';
import { useNumberSettingControl } from '@/presentation/settingsComponent/Controls/NumberSettingControl/useNumberSettingControl';

const props = defineProps<{
    label: string
    description?: string
    value: number
    min: number
    max: number
    format?: (arg0: number) => string
}>()

const emit = defineEmits<{
    (e: 'update:value', value: number): void
}>()

const {
    sliderRef,
    currentValue,
    displayValue,
    fillPercent,
    ariaLabel,
    adjustValue,
    handlePointerDown,
    handleKeydown,
} = useNumberSettingControl({
    value: () => props.value,
    label: () => props.label,
    min: () => props.min,
    max: () => props.max,
    format: () => props.format,
    onUpdate: (value) => emit('update:value', value),
})
</script>

<template>
    <SettingRow :label="props.label" :description="props.description" v-slot="{ descriptionId }">
        <div class="number-control">
            <TouchableButton :isPositive="false" @buttonPressed="adjustValue"></TouchableButton>
            <div ref="sliderRef" class="number-control__slider" role="slider" tabindex="0" :aria-label="ariaLabel"
                :aria-describedby="descriptionId" :aria-valuemin="props.min" :aria-valuemax="props.max"
                :aria-valuenow="currentValue"
                :aria-valuetext="displayValue" :style="{ '--fill-percent': fillPercent + '%' }"
                @pointerdown="handlePointerDown" @keydown="handleKeydown">
                <span class="number-control__value">{{ displayValue }}</span>
            </div>
            <TouchableButton :isPositive="true" @buttonPressed="adjustValue"></TouchableButton>
        </div>
    </SettingRow>
</template>

<style scoped>
.number-control {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px;
    background: var(--ui-panel-surface);
    border: 1px solid var(--ui-panel-border);
}

.number-control__slider {
    position: relative;
    display: flex;
    align-items: center;
    min-width: 140px;
    height: 28px;
    padding: 0;
    background: linear-gradient(to right,
            var(--ui-panel-border) 0%,
            var(--ui-panel-border) var(--fill-percent),
            var(--ui-panel-bg) var(--fill-percent),
            var(--ui-panel-bg) 100%);
    border: 1px solid var(--ui-panel-border);
    overflow: hidden;
    cursor: ew-resize;
    touch-action: pan-y pinch-zoom;
    -webkit-touch-callout: none;
    user-select: none;
    -webkit-user-select: none;
}

.number-control__slider:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 2px;
}

.number-control__value {
    position: absolute;
    left: 0;
    right: 0;
    text-align: center;
    font-size: clamp(11px, 1.4vw, 13px);
    color: var(--ui-text-primary);
    opacity: 0.6;
    pointer-events: none;
    text-shadow: 0 1px 0 var(--ui-panel-bg), 0 -1px 0 var(--ui-panel-bg);
}
</style>
