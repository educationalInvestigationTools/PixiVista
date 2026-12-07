<script setup lang="ts">
import SettingLabel from '@/presentation/settingsComponent/SettingLabel.vue';

const props = defineProps<{
    label: string
    description?: string
}>()
</script>

<template>
    <div class="setting-row">
        <div class="setting-label-area">
            <SettingLabel v-if="props.label" :label="props.label" :description="props.description" />
        </div>
        <div class="setting-control-area">
            <slot />
        </div>
    </div>
</template>

<style scoped>
.setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 10px;
    box-sizing: border-box;
    height: 40px;
    width: max-content;
    background: var(--ui-panel-row-bg);
    border: 1px solid var(--ui-panel-border);
    font-family: var(--ui-font);
}

.setting-label-area {
    display: flex;
    align-items: center;
    gap: 8px;
}

.setting-control-area {
    display: flex;
    align-items: center;
}
</style>
