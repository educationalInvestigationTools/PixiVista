<script setup lang="ts">
import EditableTimeReadout from "@/presentation/sliderComponent/EditableTimeReadout.vue";
import HeaderComponent from "@/presentation/sliderComponent/HeaderComponent.vue";
import TimeFormatSettingsButton from "@/presentation/sliderComponent/TimeFormatSettingsButton.vue";
import type { SliderFormats, SliderReadoutKey, SliderViewPort } from "@/presentation/sliderComponent/types";
import { formatTimeValue, TIME_FORMAT_KIND, TIME_UNIT, type TimeFormat } from "@/utils/timeFormatters";
import { computed, reactive, ref } from "vue";

const UPDATE_VIEW_PORT_EVENT = 'update:viewPort'

const props = defineProps<{
    viewPortUpperBound: number,
    currentViewPort: SliderViewPort,
}>()

const emit: (event: typeof UPDATE_VIEW_PORT_EVENT, value: SliderViewPort) => void =
    defineEmits([UPDATE_VIEW_PORT_EVENT])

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
        lengthSeconds: windowLengthSamples.value
    })
}

const viewPortCurrentSample = computed({
    get: () => props.currentViewPort.currentPositionSeconds,
    set: commitPosition
})

function commitLength(seconds: number) {
    emit(UPDATE_VIEW_PORT_EVENT, {
        currentPositionSeconds: viewPortCurrentSample.value,
        lengthSeconds: seconds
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

function startPointerDrag(e: PointerEvent, onPointerMove: (pointerX: number) => void) {

    function onMove(event: PointerEvent) {
        onPointerMove(event.clientX)
    }

    function onUp() {
        window.removeEventListener("pointermove", onMove)
        window.removeEventListener("pointerup", onUp)
        window.removeEventListener("pointercancel", onUp)
    }


    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
}

function startCurrentPositionInteraction(e: PointerEvent) {
    startPointerDrag(e, setCurrentPositionFromPointer)
}

const thumbWidth = 5
const thumbPercent = (100 - thumbWidth) / 100

</script>
<template>
    <div class="slider">
        <div class="slider__rows">
            <div class="slider__row slider__row--info">
                <HeaderComponent :headerText="'Start:'" :headerValue="formatReadout('start', 0)">
                    <template #settings>
                        <TimeFormatSettingsButton label="Start" :format="formats.start" :value-seconds="0"
                            @update:format="(format) => updateFormat('start', format)" />
                    </template>
                </HeaderComponent>

                <HeaderComponent :headerText="'End:'"
                    :headerValue="formatReadout('end', props.viewPortUpperBound)">
                    <template #settings>
                        <TimeFormatSettingsButton label="End" :format="formats.end"
                            :value-seconds="props.viewPortUpperBound"
                            @update:format="(format) => updateFormat('end', format)" />
                    </template>
                </HeaderComponent>

                <HeaderComponent :headerText="`${READOUT_LABELS.length}:`"
                    :headerValue="formatReadout('length', windowLengthSamples)">
                    <template #settings>
                        <TimeFormatSettingsButton :label="READOUT_LABELS.length" :format="formats.length"
                            :value-seconds="windowLengthSamples"
                            @update:format="(format) => updateFormat('length', format)" />
                    </template>
                    <template #value>
                        <EditableTimeReadout :label="READOUT_LABELS.length" :format="formats.length"
                            :value-seconds="windowLengthSamples" @commit="commitLength" />
                    </template>
                </HeaderComponent>

                <HeaderComponent :headerText="`${READOUT_LABELS.position}:`"
                    :headerValue="formatReadout('position', viewPortCurrentSample)">
                    <template #settings>
                        <TimeFormatSettingsButton :label="READOUT_LABELS.position" :format="formats.position"
                            :value-seconds="viewPortCurrentSample"
                            @update:format="(format) => updateFormat('position', format)" />
                    </template>
                    <template #value>
                        <EditableTimeReadout :label="READOUT_LABELS.position" :format="formats.position"
                            :value-seconds="viewPortCurrentSample" @commit="commitPosition" />
                    </template>
                </HeaderComponent>
            </div>

            <div class="slider__row slider__row--slider">
                <div class="slider__track-area" ref="currentSliderRef" @pointerdown="startCurrentPositionInteraction"
                    tabindex="0">
                    <div class="slider__track"></div>
                    <div class="slider__thumb"
                        :style="{ marginLeft: sliderPosition * thumbPercent + '%', width: thumbWidth + '%' }">
                    </div>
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
    position: relative;
    display: flex;
    align-items: center;
    height: 40px;
    background: var(--ui-panel-surface);
    border: 1px solid var(--ui-panel-border);
    cursor: ew-resize;
    touch-action: none;
}

.slider__track-area:focus-visible {
    outline: 1px solid var(--ui-focus-color);
    outline-offset: 1px;
}

.slider__track {
    position: absolute;
    inset: 8px 10px;
        border: 1px solid var(--ui-panel-border);
    background: repeating-linear-gradient(90deg,
            var(--ui-track-grid-dark),
            var(--ui-track-grid-dark) 1px,
            var(--ui-track-grid-light) 1px,
            var(--ui-track-grid-light) 12px);
}

.slider__thumb {
    position: relative;
    height: 18px;
    border-radius: 2px;
    background: var(--ui-text-primary);
    border: 1px solid var(--ui-panel-border);
}

.slider__thumb::after {
    content: "";
    position: absolute;
    left: 50%;
    top: -6px;
    width: 2px;
    height: 30px;
    background: var(--ui-text-primary);
    transform: translateX(-50%);
}
</style>
