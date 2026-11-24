<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import settingsGearIcon from '@assets/icons/settings-gear.svg'
import FloatingPopover from '@/presentation/utils/FloatingPopover.vue'
import {
    TIME_FORMAT_KIND,
    TIME_UNIT,
    TIME_UNITS,
    formatTimeValue,
    type TimeFormat,
    type TimeFormatKind,
    type TimeUnit,
} from '@/utils/timeFormatters'

const props = defineProps<{
    format: TimeFormat
    valueSeconds: number
    label: string
}>()

const emit = defineEmits<{
    (e: 'update:format', format: TimeFormat): void
}>()

const lastNumberUnit = ref<TimeUnit>(TIME_UNIT.seconds)
const lastClockUpTo = ref<TimeUnit>(TIME_UNIT.seconds)

watch(
    () => props.format,
    (format) => {
        if (format.kind === TIME_FORMAT_KIND.number) {
            lastNumberUnit.value = format.unit
            return
        }
        if (format.kind === TIME_FORMAT_KIND.clock) {
            lastClockUpTo.value = format.upTo
            return
        }
        throw new Error(`Unsupported time format kind: ${JSON.stringify(format)}`)
    },
    { immediate: true },
)

const preview = computed(() => formatTimeValue(props.valueSeconds, props.format))

function isSelectedUnit(unit: TimeUnit): boolean {
    if (props.format.kind === TIME_FORMAT_KIND.number) return props.format.unit === unit
    if (props.format.kind === TIME_FORMAT_KIND.clock) return props.format.upTo === unit
    throw new Error(`Unsupported time format kind: ${JSON.stringify(props.format)}`)
}

function selectKind(kind: TimeFormatKind) {
    if (props.format.kind === kind) return

    if (kind === TIME_FORMAT_KIND.number) {
        emit('update:format', { kind: TIME_FORMAT_KIND.number, unit: lastNumberUnit.value })
        return
    }

    if (kind === TIME_FORMAT_KIND.clock) {
        emit('update:format', { kind: TIME_FORMAT_KIND.clock, upTo: lastClockUpTo.value })
        return
    }

    throw new Error(`Unsupported time format kind: ${String(kind)}`)
}

function selectUnit(unit: TimeUnit) {
    if (props.format.kind === TIME_FORMAT_KIND.number) {
        emit('update:format', { kind: TIME_FORMAT_KIND.number, unit })
        return
    }

    if (props.format.kind === TIME_FORMAT_KIND.clock) {
        emit('update:format', { kind: TIME_FORMAT_KIND.clock, upTo: unit })
        return
    }

    throw new Error(`Unsupported time format kind: ${JSON.stringify(props.format)}`)
}
</script>

<template>
    <FloatingPopover placement="top-end" :offset-value="6">
        <template #trigger="{ toggle, isOpen }">
            <button class="time-format-settings__trigger" type="button" :title="'Time format for ' + props.label"
                :aria-label="'Time format for ' + props.label" :aria-expanded="isOpen" aria-haspopup="dialog"
                @click="toggle">
                <img class="time-format-settings__icon" :src="settingsGearIcon" alt="" />
            </button>
        </template>

        <template #content="{ close }">
            <div class="time-format-settings__panel" role="dialog" :aria-label="'Time format for ' + props.label"
                @keydown.esc="close">
                <div class="time-format-settings__section">
                    <span class="time-format-settings__label">Format</span>
                    <div class="time-format-settings__options">
                        <button class="time-format-settings__option"
                            :class="{ 'time-format-settings__option--active': props.format.kind === TIME_FORMAT_KIND.number }"
                            type="button" :aria-pressed="props.format.kind === TIME_FORMAT_KIND.number"
                            @click="selectKind(TIME_FORMAT_KIND.number)">
                            Number
                        </button>
                        <button class="time-format-settings__option"
                            :class="{ 'time-format-settings__option--active': props.format.kind === TIME_FORMAT_KIND.clock }"
                            type="button" :aria-pressed="props.format.kind === TIME_FORMAT_KIND.clock"
                            @click="selectKind(TIME_FORMAT_KIND.clock)">
                            Clock
                        </button>
                    </div>
                </div>

                <div class="time-format-settings__section">
                    <span class="time-format-settings__label">
                        {{ props.format.kind === TIME_FORMAT_KIND.number ? 'Unit' : 'Up to' }}
                    </span>
                    <div class="time-format-settings__options">
                        <button v-for="unit in TIME_UNITS" :key="unit" class="time-format-settings__option"
                            :class="{ 'time-format-settings__option--active': isSelectedUnit(unit) }" type="button"
                            :aria-pressed="isSelectedUnit(unit)" @click="selectUnit(unit)">
                            {{ unit }}
                        </button>
                    </div>
                </div>

                <div class="time-format-settings__preview">
                    <span class="time-format-settings__preview-label">Preview</span>
                    <span class="time-format-settings__preview-value">{{ preview }}</span>
                </div>
            </div>
        </template>
    </FloatingPopover>
</template>

<style scoped>
.time-format-settings__trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    border: none;
    border-radius: 2px;
    background: transparent;
    cursor: pointer;
}

.time-format-settings__trigger:hover {
    background: var(--ui-hover-bg);
}

.time-format-settings__trigger:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 1px;
}

.time-format-settings__icon {
    width: 12px;
    height: 12px;
    filter: var(--ui-icon-filter);
}

.time-format-settings__panel {
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-sizing: border-box;
    width: 200px;
    padding: 8px;
    color: var(--ui-text-primary);
    background: var(--ui-panel-row-bg);
    border: 1px solid var(--ui-panel-border);
    font-family: var(--ui-font);
}

.time-format-settings__section {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.time-format-settings__label {
    color: var(--ui-text-muted);
    font-size: 11px;
    letter-spacing: 1px;
}

.time-format-settings__options {
    display: flex;
    gap: 4px;
}

.time-format-settings__option {
    flex: 1;
    min-width: 0;
    padding: 4px 2px;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-surface);
    color: var(--ui-text-primary);
    font-family: inherit;
    font-size: 12px;
    cursor: pointer;
}

.time-format-settings__option:hover {
    border-color: var(--ui-focus-color);
}

.time-format-settings__option:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 1px;
}

.time-format-settings__option--active {
    background: var(--ui-text-primary);
    color: var(--ui-text-inverse);
}

.time-format-settings__preview {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid var(--ui-panel-border);
    font-family: var(--ui-font-mono);
    font-size: 12px;
}

.time-format-settings__preview-label {
    color: var(--ui-text-muted);
    font-family: var(--ui-font);
}

.time-format-settings__preview-value {
    color: var(--ui-text-primary);
}
</style>
