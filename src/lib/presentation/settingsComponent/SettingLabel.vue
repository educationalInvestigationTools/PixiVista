<script setup lang="ts">
import { computed } from 'vue';
import { INFO_TOOLTIP_TRIGGER_ATTRIBUTE, useInfoTooltip } from '@/presentation/utils/useInfoTooltip';

const props = withDefaults(defineProps<{
    label: string
    description?: string
    tabbable?: boolean
}>(), {
    tabbable: true,
})

const hasDescription = computed(() => Boolean(props.description))
const triggerAttributes = { [INFO_TOOLTIP_TRIGGER_ATTRIBUTE]: '' }

const {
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
} = useInfoTooltip()
</script>

<template>
    <span v-if="!hasDescription" class="setting-label">{{ props.label }}</span>

    <button
        v-else
        ref="triggerRef"
        type="button"
        class="setting-label setting-label--interactive"
        v-bind="triggerAttributes"
        :class="{ 'setting-label--active': isHighlighted }"
        :tabindex="props.tabbable ? undefined : -1"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? tooltipId : undefined"
        :aria-describedby="isOpen ? tooltipId : undefined"
        @click="toggle"
        @pointerdown="handlePointerDown"
        @pointerenter="handlePointerEnter"
        @pointerleave="handlePointerLeave"
        @blur="handleBlur">
        {{ props.label }}
    </button>

    <Teleport to="body">
        <div
            v-if="hasDescription && isOpen"
            :id="tooltipId"
            ref="tooltipRef"
            class="setting-label__tooltip"
            :style="floatingStyles"
            role="tooltip">
            <span class="setting-label__tooltip-title">{{ props.label }}</span>
            <span class="setting-label__tooltip-description">{{ props.description }}</span>
        </div>
    </Teleport>
</template>

<style scoped>
.setting-label {
    font-size: clamp(12px, 1.5vw, 14px);
    color: var(--ui-text-muted);
    letter-spacing: 1px;
    white-space: nowrap;
}

.setting-label--interactive {
    display: inline;
    appearance: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    font-family: inherit;
    font-weight: inherit;
    line-height: inherit;
    text-align: left;
    text-decoration: underline dotted;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    cursor: help;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
    -webkit-user-select: none;
}

.setting-label--interactive:focus-visible {
    color: var(--ui-text-primary);
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 2px;
}

.setting-label--active {
    color: var(--ui-text-primary);
}

.setting-label__tooltip {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 3px;
    max-width: 260px;
    padding: 8px 10px;
    background: var(--ui-panel-row-bg);
    border: 1px solid var(--ui-panel-border);
    border-radius: 2px;
    box-shadow: 0 4px 14px rgb(0 0 0 / 0.18);
    color: var(--ui-text-primary);
    font-family: var(--ui-font);
    font-size: 12px;
    letter-spacing: 0.02em;
    line-height: 1.4;
    text-align: left;
    white-space: normal;
    z-index: 9999;
}

.setting-label__tooltip-title {
    font-weight: 600;
    letter-spacing: 0.04em;
}

.setting-label__tooltip-description {
    color: var(--ui-text-muted);
}
</style>
