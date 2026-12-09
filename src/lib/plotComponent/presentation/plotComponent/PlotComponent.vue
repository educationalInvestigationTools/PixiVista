<script setup lang="ts">
import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import type { PlotComponentContainer } from '@/plotComponent/container/plotComponentContainer'
import { useChannelAnnotations } from '@/plotComponent/presentation/plotComponent/utils/useChannelAnnotations'
import {
    usePlotContainer,
    type PlotContainerInitError,
} from '@/plotComponent/presentation/plotComponent/utils/usePlotContainer'
import { usePlotInteractions } from '@/plotComponent/presentation/plotComponent/utils/usePlotInteractions'
import { usePlotSettings } from '@/plotComponent/presentation/plotComponent/utils/usePlotSettings'
import { usePlotViewPort } from '@/plotComponent/presentation/plotComponent/utils/usePlotViewPort'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
    MIN_VIEW_PORT_START_SECONDS,
} from '@/plotComponent/presentation/plotComponent/utils/viewPortZoom'
import {
    detectPlatform,
    modifierLabelForPlatform,
} from '@/plotComponent/presentation/plotComponent/utils/zoomModifiers'
import ZoomToolbar from '@/plotComponent/presentation/plotComponent/ZoomToolbar.vue'
import AnnotationsComponent from '@/presentation/annotationsComponent/AnnotationsComponent.vue'
import SettingsComponent from '@/presentation/settingsComponent/SettingsComponent.vue'
import SliderComponent from '@/presentation/sliderComponent/SliderComponent.vue'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'
import { isTextSelectionTarget } from '@/presentation/utils/textSelection'
import { onMounted, ref, shallowRef, useId } from 'vue'

const props = defineProps<{
    workerCallback: () => Worker
    signalSourcesManager: SignalSourceManager
}>()

const htmlContainerRef = ref<HTMLDivElement | null>(null)
const containerRef = shallowRef<PlotComponentContainer | null>(null)
const initError = ref('')
const plotReady = ref(false)

const signalsLargestDurationSeconds = Math.max(
    ...props.signalSourcesManager.allSignalsBuildData.map((signal) => signal.totalSeconds),
)

function getEventMediator() {
    return containerRef.value?.eventMediator ?? null
}

const {
    heightPerChannel,
    showMetricsPanel,
    showAnnotationsPanel,
    themeMode,
    settingsTrees,
    updateSettingChoice,
    applyTheme,
} = usePlotSettings({ getEventMediator })

const {
    annotations: annotationsTree,
    visibleChannels,
    rebuild: rebuildAnnotations,
} = useChannelAnnotations({
    signalSourcesManager: props.signalSourcesManager,
})

const {
    viewPortRef,
    canZoomIn,
    canZoomOut,
    resetDisabled,
    updateViewPort,
    zoomIn,
    zoomOut,
    resetViewPort,
    updateViewPortFromSlider,
    zoomAt,
    zoomByFactor,
    panByFraction,
    syncViewPort,
} = usePlotViewPort({
    durationSeconds: signalsLargestDurationSeconds,
    getEventMediator,
})

const { bindInteractions, applyCurrentViewportScale } = usePlotInteractions({
    htmlContainerRef,
    viewPortRef,
    onPan: (nextSeconds) => {
        if (!plotReady.value) return
        return updateViewPort(nextSeconds)
    },
    onZoomAt: (factor, anchorFraction) => {
        if (!plotReady.value) return
        return zoomAt(factor, anchorFraction)
    },
    onZoomByFactor: (factor) => {
        if (!plotReady.value) return
        return zoomByFactor(factor)
    },
    onPanByFraction: (fraction) => {
        if (!plotReady.value) return
        return panByFraction(fraction)
    },
    onViewportScaleChange: (isScaled) =>
        containerRef.value?.applyViewportTouchAction(isScaled),
})

const { createContainer, initializeContainer } = usePlotContainer({
    containerRef,
    signalSourcesManager: props.signalSourcesManager,
    workerCallback: props.workerCallback,
    onError: (error) => {
        console.error('Plot observer failed', error)
        plotReady.value = false
        initError.value = formatPlotRuntimeError(error)
    },
})

const { performanceMetricsRef, bindPerformanceMetrics } = usePerformanceMetricsBridge()

const zoomHelpId = useId()
const initialWindowLabel = `${INITIAL_VIEW_PORT_START_SECONDS}–${INITIAL_VIEW_PORT_START_SECONDS + INITIAL_VIEW_PORT_LENGTH_SECONDS}`
const plotHelpText =
    'Signal plot. Drag with the mouse to pan. Use the arrow keys to zoom and pan. ' +
    'Hold Ctrl or Command and scroll over the plot to zoom at the pointer. ' +
    'Use the Zoom out, Zoom in, and Reset view buttons. ' +
    `Reset returns to the initial ${initialWindowLabel} second window.`

const modifierLabel = modifierLabelForPlatform(detectPlatform())

onMounted(async () => {
    const element = htmlContainerRef.value
    if (!element) {
        return
    }

    applyTheme(themeMode.value)

    const container = createContainer()
    rebuildAnnotations(container.eventMediator)
    bindInteractions()

    const initResult = await initializeContainer(element)
    if (!initResult.ok) {
        initError.value = formatPlotInitError(initResult.error)
        console.error('Failed to initialize the plot', initResult.error)
        return
    }

    plotReady.value = true
    applyCurrentViewportScale()
    void syncViewPort()
    bindPerformanceMetrics(container.eventMediator)
})

function formatPlotInitError(error: PlotContainerInitError): string {
    const detail = error.reason?.message ?? error.message
    return `Unable to initialize the plot: ${detail}`
}

function formatPlotRuntimeError(error: Error): string {
    return `Unable to update the plot: ${error.message}`
}

function handleSelectionPointerDown(event: PointerEvent) {
    if (isTextSelectionTarget(event.target)) return
    window.getSelection()?.removeAllRanges()
}

function handleDoubleClickSelection(event: MouseEvent) {
    if (isTextSelectionTarget(event.target)) return
    window.getSelection()?.removeAllRanges()
}
</script>

<template>
    <div
        class="plot__container"
        @pointerdown="handleSelectionPointerDown"
        @dblclick="handleDoubleClickSelection"
    >
        <p v-if="initError" class="plot__error" role="alert">{{ initError }}</p>
        <SettingsComponent
            v-if="initError === ''"
            :trees="settingsTrees"
            @update:choice="updateSettingChoice"
        >
        </SettingsComponent>
        <AnnotationsComponent
            v-if="showAnnotationsPanel && initError === ''"
            :annotations="annotationsTree"
        ></AnnotationsComponent>
        <div v-if="initError === ''" class="plot__frame">
            <ZoomToolbar
                :can-zoom-in="canZoomIn"
                :can-zoom-out="canZoomOut"
                :reset-disabled="resetDisabled"
                :modifier-label="modifierLabel"
                :reset-window-label="initialWindowLabel"
                :help-id="zoomHelpId"
                @zoom-in="zoomIn"
                @zoom-out="zoomOut"
                @reset="resetViewPort"
            />
            <div
                ref="htmlContainerRef"
                class="canvas__container"
                tabindex="0"
                role="group"
                aria-label="Signal plot"
                :aria-describedby="zoomHelpId"
                :style="{
                    height: heightPerChannel * (visibleChannels + 1) + 'px',
                }"
            >
                <div class="canvas__kbd-rail" aria-hidden="true">
                    <span class="canvas__kbd-hint">↑↓ zoom · ←→ pan</span>
                </div>
            </div>
        </div>
        <p :id="zoomHelpId" class="plot__sr-only">{{ plotHelpText }}</p>
        <SliderComponent
            v-if="initError === ''"
            :viewPortLowerBound="MIN_VIEW_PORT_START_SECONDS"
            :currentViewPort="{
                currentPositionSeconds: viewPortRef.startSeconds,
                lengthSeconds: viewPortRef.lengthSeconds,
            }"
            :viewPortUpperBound="signalsLargestDurationSeconds"
            @update:viewPort="updateViewPortFromSlider"
        >
        </SliderComponent>
        <MetricsComponent
            :metrics="performanceMetricsRef"
            v-if="showMetricsPanel && initError === ''"
        ></MetricsComponent>
    </div>
</template>

<style scoped>
.plot__container {
    display: flex;
    flex-direction: column;
}

.plot__error {
    margin: 0;
    padding: 12px;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-bg);
    color: var(--ui-text-primary);
    font-family: var(--ui-font);
}

.plot__frame {
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-bg);
}

.canvas__container {
    position: relative;
    outline: none;
}

.canvas__container::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 9;
    box-shadow: inset 0 0 0 2px var(--ui-focus-color);
    opacity: 0;
    pointer-events: none;
}

.canvas__container:focus-visible::after {
    opacity: 1;
}

.canvas__kbd-rail {
    position: sticky;
    top: calc(100dvh - 8px);
    z-index: 4;
    height: 0;
    pointer-events: none;
}

.canvas__kbd-hint {
    position: absolute;
    left: 8px;
    bottom: 42px;
    padding: 3px 6px;
    border: 1px solid var(--ui-panel-border);
    background: var(--ui-panel-surface);
    color: var(--ui-text-muted);
    font-family: var(--ui-font);
    font-size: 10px;
    letter-spacing: 0.01em;
    white-space: nowrap;
    opacity: 0;
    visibility: hidden;
    transition:
        opacity 120ms ease,
        visibility 120ms ease;
}

.canvas__container:focus-visible .canvas__kbd-hint {
    opacity: 1;
    visibility: visible;
}

.plot__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
}

@media (prefers-reduced-motion: reduce) {
    .canvas__kbd-hint {
        transition: none;
    }
}
</style>
