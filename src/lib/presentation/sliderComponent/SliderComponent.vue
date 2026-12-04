<script setup lang="ts">
import EditableTimeReadout from '@/presentation/sliderComponent/EditableTimeReadout.vue'
import HeaderComponent from '@/presentation/sliderComponent/HeaderComponent.vue'
import TimeFormatSettingsButton from '@/presentation/sliderComponent/TimeFormatSettingsButton.vue'
import type {
    SliderFormats,
    SliderReadoutKey,
    SliderViewPort,
} from '@/presentation/sliderComponent/types'
import { useExclusivePointerDrag } from '@/presentation/utils/useExclusivePointerDrag'
import {
    formatTimeValue,
    TIME_FORMAT_KIND,
    TIME_UNIT,
    type TimeFormat,
} from '@/utils/timeFormatters'
import { computed, reactive, ref } from 'vue'

const UPDATE_VIEW_PORT_EVENT = 'update:viewPort'

const props = defineProps<{
    viewPortUpperBound: number
    currentViewPort: SliderViewPort
}>()

const emit: (event: typeof UPDATE_VIEW_PORT_EVENT, value: SliderViewPort) => void = defineEmits([
    UPDATE_VIEW_PORT_EVENT,
])

const READOUT_LABELS = {
    length: 'Window Length',
    position: 'Position',
} as const

const formats = reactive<SliderFormats>({
    start: { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.seconds },
    end: { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.seconds },
    length: { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.seconds },
    position: { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.seconds },
})

function updateFormat(key: SliderReadoutKey, format: TimeFormat) {
    formats[key] = format
}

function formatReadout(key: SliderReadoutKey, seconds: number): string {
    return formatTimeValue(seconds, formats[key])
}

const windowLengthSamples = computed(() => props.currentViewPort.lengthSeconds)

function commitPosition(seconds: number) {
    emit(UPDATE_VIEW_PORT_EVENT, {
        currentPositionSeconds: seconds,
        lengthSeconds: windowLengthSamples.value,
    })
}

const viewPortCurrentSample = computed({
    get: () => props.currentViewPort.currentPositionSeconds,
    set: commitPosition,
})

function commitLength(seconds: number) {
    emit(UPDATE_VIEW_PORT_EVENT, {
        currentPositionSeconds: viewPortCurrentSample.value,
        lengthSeconds: seconds,
    })
}

const sliderPosition = computed(() => {
    const maxStart = Math.max(0, props.viewPortUpperBound - windowLengthSamples.value)
    if (maxStart === 0) return 0

    const boundedStart = Math.max(0, Math.min(maxStart, viewPortCurrentSample.value))
    return (boundedStart / maxStart) * 100
})

const currentSliderRef = ref<HTMLElement | null>(null)

function setCurrentPositionFromPointer(pointerX: number) {
    const el = currentSliderRef.value
    if (!el) return

    const rect = el.getBoundingClientRect()
    if (rect.width === 0) return

    const ratio = Math.max(0, Math.min(1, (pointerX - rect.left) / rect.width))
    const maxStart = Math.max(0, props.viewPortUpperBound - windowLengthSamples.value)
    const nextStart = ratio * maxStart

    viewPortCurrentSample.value = nextStart
}

const { handlePointerDown } = useExclusivePointerDrag(currentSliderRef, {
    onStart: () => currentSliderRef.value?.focus({ preventScroll: true }),
    onMove: setCurrentPositionFromPointer,
})

const sliderProgress = computed(() => sliderPosition.value / 100)
</script>
<template>
    <div class="slider">
        <div class="slider__rows">
            <div class="slider__row slider__row--info">
                <HeaderComponent :headerText="'Start:'" :headerValue="formatReadout('start', 0)">
                    <template #settings>
                        <TimeFormatSettingsButton
                            label="Start"
                            :format="formats.start"
                            :value-seconds="0"
                            @update:format="(format) => updateFormat('start', format)"
                        />
                    </template>
                </HeaderComponent>

                <HeaderComponent
                    :headerText="'End:'"
                    :headerValue="formatReadout('end', props.viewPortUpperBound)"
                >
                    <template #settings>
                        <TimeFormatSettingsButton
                            label="End"
                            :format="formats.end"
                            :value-seconds="props.viewPortUpperBound"
                            @update:format="(format) => updateFormat('end', format)"
                        />
                    </template>
                </HeaderComponent>

                <HeaderComponent
                    :headerText="`${READOUT_LABELS.length}:`"
                    :headerValue="formatReadout('length', windowLengthSamples)"
                >
                    <template #settings>
                        <TimeFormatSettingsButton
                            :label="READOUT_LABELS.length"
                            :format="formats.length"
                            :value-seconds="windowLengthSamples"
                            @update:format="(format) => updateFormat('length', format)"
                        />
                    </template>
                    <template #value>
                        <EditableTimeReadout
                            :label="READOUT_LABELS.length"
                            :format="formats.length"
                            :value-seconds="windowLengthSamples"
                            @commit="commitLength"
                        />
                    </template>
                </HeaderComponent>

                <HeaderComponent
                    :headerText="`${READOUT_LABELS.position}:`"
                    :headerValue="formatReadout('position', viewPortCurrentSample)"
                >
                    <template #settings>
                        <TimeFormatSettingsButton
                            :label="READOUT_LABELS.position"
                            :format="formats.position"
                            :value-seconds="viewPortCurrentSample"
                            @update:format="(format) => updateFormat('position', format)"
                        />
                    </template>
                    <template #value>
                        <EditableTimeReadout
                            :label="READOUT_LABELS.position"
                            :format="formats.position"
                            :value-seconds="viewPortCurrentSample"
                            @commit="commitPosition"
                        />
                    </template>
                </HeaderComponent>
            </div>

            <div class="slider__row slider__row--slider">
                <div
                    class="slider__track-area"
                    ref="currentSliderRef"
                    tabindex="0"
                    :style="{ '--slider-progress': sliderProgress }"
                >
                    <div class="slider__track"></div>
                    <div
                        class="slider__thumb-hit"
                        aria-hidden="true"
                        @pointerdown="handlePointerDown"
                    ></div>
                    <div class="slider__thumb" @pointerdown="handlePointerDown"></div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.slider {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    color: var(--ui-text-primary);
    background: var(--ui-panel-bg);
    border: 1px solid var(--ui-panel-border);
    font-family: var(--ui-font);
}

.slider__rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.slider__row {
    padding: 8px 10px;
    background: var(--ui-panel-row-bg);
    border: 1px solid var(--ui-panel-border);
    min-width: 0;
}

.slider__row--info {
    box-sizing: border-box;
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    padding: 6px 4px;
    justify-content: space-between;
}

.slider__row--slider {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.slider__track-area {
    --slider-thumb-width: calc(5% + 2px);
    --slider-thumb-height: 20px;
    --slider-thumb-inset: 1px;
    --slider-thumb-left: calc(
        var(--slider-thumb-inset) + var(--slider-progress) *
            (100% - var(--slider-thumb-width) - 2 * var(--slider-thumb-inset))
    );
    --slider-thumb-centre: calc(var(--slider-thumb-left) + var(--slider-thumb-width) / 2);
    --slider-thumb-hit-width: max(44px, var(--slider-thumb-width));
    position: relative;
    height: 40px;
    background: var(--ui-panel-surface);
    border: 1px solid var(--ui-panel-border);
    cursor: default;
    touch-action: pan-y pinch-zoom;
    -webkit-touch-callout: none;
}

.slider__track-area:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 1px;
}

.slider__track {
    position: absolute;
    inset: 8px 10px;
    border: 1px solid var(--ui-panel-border);
    background: repeating-linear-gradient(
        90deg,
        var(--ui-track-grid-dark),
        var(--ui-track-grid-dark) 1px,
        var(--ui-track-grid-light) 1px,
        var(--ui-track-grid-light) 12px
    );
}

.slider__thumb {
    position: absolute;
    top: calc((100% - var(--slider-thumb-height)) / 2);
    left: var(--slider-thumb-left);
    box-sizing: border-box;
    width: var(--slider-thumb-width);
    height: var(--slider-thumb-height);
    border-radius: 2px;
    background: var(--ui-text-primary);
    border: 1px solid var(--ui-panel-border);
    cursor: ew-resize;
    touch-action: none;
}

.slider__thumb-hit {
    position: absolute;
    top: 0;
    left: clamp(
        calc(var(--slider-thumb-hit-width) / 2),
        var(--slider-thumb-centre),
        calc(100% - var(--slider-thumb-hit-width) / 2)
    );
    width: var(--slider-thumb-hit-width);
    height: 100%;
    transform: translateX(-50%);
    cursor: ew-resize;
    touch-action: none;
}

.slider__thumb::after {
    content: '';
    position: absolute;
    left: 50%;
    top: -6px;
    width: 2px;
    height: 30px;
    background: var(--ui-text-primary);
    transform: translateX(-50%);
}
</style>
