<script setup lang="ts">
defineProps<{
    message: string
}>()
</script>

<template>
    <p v-if="message" class="debug__error" role="alert">{{ message }}</p>
</template>

<style scoped>
.debug__error {
    margin: 0;
    padding: 12px;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-bg);
    color: var(--ui-text-primary);
    font-family: var(--ui-font);
}
</style>
