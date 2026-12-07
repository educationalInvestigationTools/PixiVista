<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId } from 'vue';
import { useFloating, offset, flip, shift, autoUpdate } from '@floating-ui/vue';
import { useEventListener } from '@vueuse/core';
import { openSettingLabelId } from '@/presentation/settingsComponent/settingLabelState';

const props = defineProps<{
    label: string
    description?: string
}>()

const triggerRef = ref<HTMLButtonElement | null>(null)
const tooltipRef = ref<HTMLElement | null>(null)
const isHovered = ref(false)

const tooltipId = useId()
const hasDescription = computed(() => Boolean(props.description))
const isOpen = computed(() => openSettingLabelId.value === tooltipId)
const isHighlighted = computed(() => isHovered.value || isOpen.value)

const { floatingStyles } = useFloating(triggerRef, tooltipRef, {
    placement: 'bottom-start',
    whileElementsMounted: autoUpdate,
    middleware: [
        offset(6),
        flip(),
        shift({ padding: 8 }),
    ],
})

function isEventInside(event: Event) {
    const path = event.composedPath()
    return [triggerRef.value, tooltipRef.value].some(
        (target) => target !== null && path.includes(target),
    )
}

function toggle() {
    openSettingLabelId.value = isOpen.value ? null : tooltipId
}

function close() {
    if (!isOpen.value) return
    openSettingLabelId.value = null
}

let focusCameFromPointer = false

function handlePointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    focusCameFromPointer = true
}

function handlePointerEnter(event: PointerEvent) {
    if (event.pointerType === 'touch') return

    isHovered.value = true

    const activeElement = document.activeElement
    const focusIsIdle = activeElement === null || activeElement === document.body
    const focusIsLabel =
        activeElement instanceof HTMLElement &&
        activeElement.classList.contains('setting-label--interactive')

    if ((focusIsIdle || focusIsLabel) && activeElement !== triggerRef.value) {
        triggerRef.value?.focus({ preventScroll: true })
        focusCameFromPointer = true
    }
}

function handlePointerLeave(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    isHovered.value = false

    if (!focusCameFromPointer) return

    focusCameFromPointer = false
    triggerRef.value?.blur()
}

function handleBlur() {
    focusCameFromPointer = false
}

function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || openSettingLabelId.value === null) return

    event.stopPropagation()
    openSettingLabelId.value = null
}

onBeforeUnmount(close)

useEventListener('pointerdown', (event) => {
    if (!isOpen.value || isEventInside(event)) return
    close()
}, { capture: true })
</script>

<template>
    <span v-if="!hasDescription" class="setting-label">{{ props.label }}</span>

    <button
        v-else
        ref="triggerRef"
        type="button"
        class="setting-label setting-label--interactive"
        :class="{ 'setting-label--active': isHighlighted }"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? tooltipId : undefined"
        :aria-describedby="isOpen ? tooltipId : undefined"
        @click="toggle"
        @pointerdown="handlePointerDown"
        @pointerenter="handlePointerEnter"
        @pointerleave="handlePointerLeave"
        @blur="handleBlur"
        @keydown="handleKeydown">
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
    letter-spacing: inherit;
    text-align: left;
    text-decoration: underline dotted;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    cursor: help;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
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
