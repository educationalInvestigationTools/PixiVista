<script lang="ts">
let nextDescriptionId = 0
</script>

<script setup lang="ts">
import { computed, useSlots } from 'vue';
import SettingLabel from '@/presentation/settingsComponent/SettingLabel.vue';

const props = defineProps<{
    label: string
    description?: string
}>()

const slots = useSlots()
const descriptionId = `setting-row-description-${nextDescriptionId}`
nextDescriptionId += 1
const hasControl = computed(() => Boolean(slots.default))
</script>

<template>
    <div class="setting-row">
        <div class="setting-label-area">
            <SettingLabel v-if="props.label" :label="props.label" :description="props.description"
                :tabbable="!hasControl" />
            <span v-if="props.description" :id="descriptionId" class="setting-row__description">
                {{ props.description }}
            </span>
        </div>
        <div class="setting-control-area">
            <slot :description-id="props.description ? descriptionId : undefined" />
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

.setting-row__description {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
}
</style>
