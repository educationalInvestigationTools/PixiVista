<script setup lang="ts">
import { autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/vue'
import { onClickOutside, onKeyStroke } from '@vueuse/core'
import { computed, onBeforeUnmount, ref } from 'vue'

const props = defineProps<{
    anchor: HTMLElement | null
    message: string
}>()

const emit = defineEmits<{
    (e: 'close'): void
}>()

const HINT_AUTO_HIDE_MS = 3000

const hintRef = ref<HTMLElement | null>(null)
const anchorRef = computed(() => props.anchor)
const { floatingStyles } = useFloating(anchorRef, hintRef, {
    placement: 'top',
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip(), shift()],
})

let isClosed = false

function close() {
    if (isClosed) return
    isClosed = true
    emit('close')
}

const hintTimeout = setTimeout(close, HINT_AUTO_HIDE_MS)

onClickOutside(hintRef, close, { ignore: [anchorRef] })
onKeyStroke('Escape', close)

onBeforeUnmount(() => {
    clearTimeout(hintTimeout)
})
</script>

<template>
    <Teleport to="body">
        <div ref="hintRef" class="editable-time__hint" role="alert" :style="floatingStyles">
            <span class="editable-time__hint-title">Invalid format</span>
            <span class="editable-time__hint-message">{{ props.message }}</span>
        </div>
    </Teleport>
</template>

<style scoped>
.editable-time__hint {
    display: flex;
    flex-direction: column;
    gap: 3px;
    box-sizing: border-box;
    max-width: 220px;
    padding: 7px 9px;
    background: var(--ui-panel-row-bg);
    border: 1px solid var(--ui-error-color);
    color: var(--ui-text-primary);
    font-family: var(--ui-font);
    font-size: 12px;
    z-index: 9999;
}

.editable-time__hint-title {
    color: var(--ui-error-color);
    font-size: 10px;
    letter-spacing: 1px;
    text-transform: uppercase;
}

.editable-time__hint-message {
    color: var(--ui-text-primary);
}
</style>
