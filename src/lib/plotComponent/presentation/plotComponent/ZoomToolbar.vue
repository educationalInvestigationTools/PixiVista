<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isZoomWheelGesture } from '@/plotComponent/presentation/plotComponent/utils/zoomModifiers'

const props = defineProps<{
    canZoomIn: boolean
    canZoomOut: boolean
    resetDisabled: boolean
    modifierLabel: string
    resetWindowLabel: string
    helpId: string
}>()

const emit = defineEmits<{
    (e: 'zoomIn'): void
    (e: 'zoomOut'): void
    (e: 'reset'): void
}>()

const toolbarRef = ref<HTMLElement | null>(null)

const wheelListenerOptions: AddEventListenerOptions = { passive: false }

function handleToolbarWheel(event: WheelEvent) {
    if (isZoomWheelGesture(event)) {
        event.preventDefault()
    }
}

onMounted(() => {
    toolbarRef.value?.addEventListener('wheel', handleToolbarWheel, wheelListenerOptions)
})

onBeforeUnmount(() => {
    toolbarRef.value?.removeEventListener('wheel', handleToolbarWheel, wheelListenerOptions)
})
</script>

<template>
    <div ref="toolbarRef" class="zoom-toolbar">
        <p class="zoom-toolbar__hint">{{ props.modifierLabel }} + scroll to zoom</p>
        <div
            class="zoom-toolbar__controls"
            role="group"
            aria-label="Plot zoom controls"
            :aria-describedby="props.helpId"
        >
            <button
                type="button"
                class="zoom-toolbar__button"
                aria-label="Zoom out"
                :disabled="!props.canZoomOut"
                @click="emit('zoomOut')"
            >
                <span aria-hidden="true">−</span>
            </button>
            <button
                type="button"
                class="zoom-toolbar__button"
                aria-label="Zoom in"
                :disabled="!props.canZoomIn"
                @click="emit('zoomIn')"
            >
                <span aria-hidden="true">+</span>
            </button>
            <button
                type="button"
                class="zoom-toolbar__button zoom-toolbar__button--reset"
                aria-label="Reset view"
                :title="`Reset view to ${props.resetWindowLabel} s`"
                :disabled="props.resetDisabled"
                @click="emit('reset')"
            >
                <span aria-hidden="true">↺</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.zoom-toolbar {
    position: sticky;
    top: 0;
    z-index: 6;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    box-sizing: border-box;
    min-height: 36px;
    padding: 2px 8px;
    border-bottom: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-surface);
    font-family: var(--ui-font);
}

.zoom-toolbar__hint {
    margin: 0;
    color: var(--ui-text-muted);
    font-size: 10px;
    letter-spacing: 0.01em;
    white-space: nowrap;
}

.zoom-toolbar__controls {
    display: flex;
    gap: 4px;
}

.zoom-toolbar__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid var(--ui-panel-border);
    border-radius: 0;
    background: var(--ui-panel-surface);
    color: var(--ui-text-primary);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
}

.zoom-toolbar__button:hover:not(:disabled) {
    background: var(--ui-hover-bg);
}

.zoom-toolbar__button:focus-visible {
    outline: 2px solid var(--ui-focus-color);
    outline-offset: 2px;
}

.zoom-toolbar__button:disabled {
    opacity: 0.38;
    color: var(--ui-text-muted);
    background: transparent;
    cursor: not-allowed;
}

.zoom-toolbar__button--reset {
    font-size: 14px;
}

@media (max-width: 699px) {
    .zoom-toolbar__hint {
        display: none;
    }

    .zoom-toolbar__button {
        width: 30px;
        height: 30px;
    }
}
</style>
