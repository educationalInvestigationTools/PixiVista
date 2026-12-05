<script setup lang="ts">
import { computed } from 'vue';
import { usePressAndHold } from '@/presentation/utils/usePressAndHold';

const props = defineProps<{
    isPositive: boolean
}>()

const emit = defineEmits<{
    (e: 'buttonPressed', value: number): void
}>()

const direction = computed(() => props.isPositive ? 1 : -1)
const ariaLabel = computed(() => props.isPositive ? 'Increase value' : 'Decrease value')

const { targetRef: buttonRef, handlePointerDown } = usePressAndHold({
    onPress: () => emit('buttonPressed', direction.value),
})

function isPointerGeneratedClick(event: MouseEvent) {
    return event instanceof PointerEvent && event.pointerType !== ''
}

function handleClick(event: MouseEvent) {
    if (event.detail !== 0) return
    if (isPointerGeneratedClick(event)) return
    emit('buttonPressed', direction.value)
}
</script>

<template>

    <button ref="buttonRef" class="number-control__button" type="button" :aria-label="ariaLabel" @contextmenu.prevent
        @pointerdown="handlePointerDown" @click="handleClick">
        {{ props.isPositive ? '+' : '-' }}
    </button>

</template>

<style scoped>
.number-control__button {
    width: 28px;
    height: 28px;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-bg);
    color: var(--ui-text-primary);
    cursor: pointer;
    font-size: 16px;
    line-height: 1;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
}

.number-control__button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.number-control__button:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 1px;
}
</style>
