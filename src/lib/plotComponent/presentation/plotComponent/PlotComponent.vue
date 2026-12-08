<script setup lang="ts">
import { ContainerDestroyedDuringInitError } from '@/core/componentContainer'
import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge'
import { ChangeViewPortCommand } from '@/plotComponent/application/commands/changeViewPortCommand'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import type { ViewPort } from '@/plotComponent/application/types/viewPort'
import { PlotComponentContainer } from '@/plotComponent/container/plotComponentContainer'
import { useKeysForViewPort } from '@/plotComponent/presentation/plotComponent/utils/useKeysForViewPort'
import { usePinchForZoom } from '@/plotComponent/presentation/plotComponent/utils/usePinchForZoom'
import { useWheelForZoom } from '@/plotComponent/presentation/plotComponent/utils/useWheelForZoom'

import { isTextSelectionTarget } from '@/presentation/utils/textSelection'
import { ref, computed, onMounted, onBeforeUnmount, useId, type Ref } from 'vue'
import SliderComponent from '@/presentation/sliderComponent/SliderComponent.vue'
import SettingsComponent from '@/presentation/settingsComponent/SettingsComponent.vue'
import AnnotationsComponent from '@/presentation/annotationsComponent/AnnotationsComponent.vue'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'
import {
    ColorProperty,
    ShapeProperty,
    type AnnotationNode,
} from '@/presentation/annotationsComponent/objectAnnotationData'
import type { SliderViewPort } from '@/presentation/sliderComponent/types'
import type { AnyUpdateChoice } from '@/presentation/settingsComponent/settingsChoice'
import {
    ChoiceTreeNode,
    type SettingsTreeNode,
    LabelTreeNode,
} from '@/presentation/settingsComponent/settingsTreeNodes'
import { commonSettingDescriptions } from '@/presentation/settingsComponent/settingDescriptions'
import {
    ChannelAnnotationNode,
    RootAnnotationNode,
} from '@/plotComponent/presentation/plotComponent/plotAnnotationNode'
import { useViewPortDrag } from '@/plotComponent/presentation/plotComponent/utils/useHorizontalScrolling'
import { isScaledViewport } from '@/plotComponent/presentation/plotComponent/utils/isScaledViewport'
import { useViewportTouchAction } from '@/plotComponent/presentation/plotComponent/utils/useViewportTouchAction'
import { ChangeCanvasResolutionCommand } from '@/application/commands/changeCanvasResolutionCommand'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { ThemeName } from '@/infrastructure/themes/theme'
import { ChangeThemeCommand } from '@/application/commands/changeThemeCommand'
import ZoomToolbar from '@/plotComponent/presentation/plotComponent/ZoomToolbar.vue'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
    MIN_VIEW_PORT_START_SECONDS,
    ZOOM_IN_BUTTON_FACTOR,
    ZOOM_OUT_BUTTON_FACTOR,
    canZoomIn as canZoomInViewPort,
    canZoomOut as canZoomOutViewPort,
    clampViewPort,
    isInitialViewPort,
    zoomViewPortAt,
    zoomViewPortAtCentre,
} from '@/plotComponent/presentation/plotComponent/utils/viewPortZoom'
import {
    detectPlatform,
    modifierLabelForPlatform,
} from '@/plotComponent/presentation/plotComponent/utils/zoomModifiers'

const props = defineProps<{
    workerCallback: () => Worker
    signalSourcesManager: SignalSourceManager
}>()

const heightPerChannel = ref(100)

const htmlContainerRef = ref<HTMLDivElement | null>(null)
let diContainer: PlotComponentContainer | null = null

const signalsLargestDurationSeconds = Math.max(
    ...props.signalSourcesManager.allSignalsBuildData.map((signal) => signal.totalSeconds),
)
const viewPortRef: Ref<ViewPort> = ref({
    startSeconds: INITIAL_VIEW_PORT_START_SECONDS,
    lengthSeconds: INITIAL_VIEW_PORT_LENGTH_SECONDS,
})

const zoomHelpId = useId()
const initialWindowLabel = `${INITIAL_VIEW_PORT_START_SECONDS}–${INITIAL_VIEW_PORT_START_SECONDS + INITIAL_VIEW_PORT_LENGTH_SECONDS}`
const plotHelpText =
    'Signal plot. Drag with the mouse to pan. Use the arrow keys to zoom and pan. ' +
    'Hold Ctrl or Command and scroll over the plot to zoom at the pointer. ' +
    'Use the Zoom out, Zoom in, and Reset view buttons. ' +
    `Reset returns to the initial ${initialWindowLabel} second window.`

const modifierLabel = modifierLabelForPlatform(detectPlatform())

const canZoomIn = computed(() => canZoomInViewPort(viewPortRef.value.lengthSeconds))
const canZoomOut = computed(() => canZoomOutViewPort(viewPortRef.value.lengthSeconds))
const resetDisabled = computed(() => isInitialViewPort(viewPortRef.value))

const { performanceMetricsRef, bindPerformanceMetrics } = usePerformanceMetricsBridge()

const showMetricsPanel = ref(true)
const showAnnotationsPanel = ref(true)
const showMetricsSettingId = 'show-metrics-panel'
const showAnnotationsSettingId = 'show-annotations-panel'
const heightPerChannelSettingId = 'height-per-channel'
const themeSettingId = 'theme-mode'
const channelsRootId = 'channels'
const channelsGroupLabel = 'Channels'
const channelIdPrefix = 'channel:'
const themeMode = ref(getInitialTheme())

const canvasResolutionId = 'canvas-resolution'
const canvasResolution = ref(0.2)

const settingsTrees = computed<SettingsTreeNode[]>(() => [
    new LabelTreeNode(
        'visibility-settings',
        'Visibility',
        [
            new ChoiceTreeNode({
                id: showMetricsSettingId,
                label: 'Metrics',
                description: commonSettingDescriptions.metrics,
                value: showMetricsPanel.value,
            }),
            new ChoiceTreeNode({
                id: showAnnotationsSettingId,
                label: 'Annotations',
                description: commonSettingDescriptions.annotations,
                value: showAnnotationsPanel.value,
            }),
        ],
        'Panels that can be shown or hidden around the plot.',
    ),
    new LabelTreeNode(
        'plot-settings',
        'Plot',
        [
            new ChoiceTreeNode({
                id: heightPerChannelSettingId,
                label: 'Channel height',
                description: commonSettingDescriptions.heightPerChannel,
                value: heightPerChannel.value,
                min: 60,
                max: 200,
                format: (x) => x + ' px',
            }),
        ],
        'Layout options for the plot canvas.',
    ),
    new LabelTreeNode(
        'personalization-settings',
        'Personalization',
        [
            new ChoiceTreeNode({
                id: themeSettingId,
                label: 'Theme',
                description: commonSettingDescriptions.theme,
                value: themeMode.value,
                options: ['dark', 'light'],
                format: (value: string) => value.charAt(0).toUpperCase() + value.slice(1),
            }),
        ],
        'Appearance settings for the interface.',
    ),
    new LabelTreeNode(
        'quality',
        'Quality',
        [
            new ChoiceTreeNode({
                id: canvasResolutionId,
                label: 'Canvas Resolution',
                description: 'Resolution scale of the rendered plot. Higher values look sharper but cost more GPU time.',
                value: canvasResolution.value,
                min: 0,
                max: 1,
            }),
        ],
        'Rendering options that trade performance for image quality.',
    ),
])

function updateSettingChoice(settingUpdate: AnyUpdateChoice) {
    if (settingUpdate.id === showMetricsSettingId) {
        showMetricsPanel.value = settingUpdate.value as boolean
    }

    if (settingUpdate.id === showAnnotationsSettingId) {
        showAnnotationsPanel.value = settingUpdate.value as boolean
    }

    if (settingUpdate.id === themeSettingId) {
        themeMode.value = settingUpdate.value as ThemeName
        applyTheme(themeMode.value)
    }

    if (settingUpdate.id === heightPerChannelSettingId) {
        heightPerChannel.value = settingUpdate.value as number
    }

    if (settingUpdate.id === canvasResolutionId) {
        canvasResolution.value = settingUpdate.value as number
        diContainer?.eventMediator.publish(
            new ChangeCanvasResolutionCommand(canvasResolution.value),
        )
    }
}

const annotationsTree: Ref<AnnotationNode[]> = ref([])

const visibleChannels = computed(() => {
    if (annotationsTree.value.length === 0) return 0
    const channelsNode = annotationsTree.value[0]!.children
    return channelsNode.reduce((count, node) => {
        return count + (node.visibility.Value ? 1 : 0)
    }, 0)
})

onMounted(async () => {
    if (!htmlContainerRef.value) {
        return
    }
    applyTheme(themeMode.value)

    diContainer = new PlotComponentContainer(
        props.signalSourcesManager,
        props.workerCallback,
    )
    annotationsTree.value = buildAnnotationsTree()
    /*composables should go before the first await statment, Vue says*/
    htmlContainerRef.value.addEventListener(
        'touchstart',
        (e: TouchEvent) => {
            if (e.touches.length > 1 && !isScaledViewport()) {
                e.preventDefault()
            }
        },
        { passive: false },
    )

    useViewportTouchAction(htmlContainerRef)

    const pinchZoomCallback = (zoomFactor: number) => {
        updateViewPort(undefined, viewPortRef.value.lengthSeconds * zoomFactor)
    }

    useWheelForZoom(htmlContainerRef, (factor, anchorFraction) => {
        const nextViewPort = zoomViewPortAt(
            viewPortRef.value,
            factor,
            anchorFraction,
            signalsLargestDurationSeconds,
        )
        updateViewPort(nextViewPort.startSeconds, nextViewPort.lengthSeconds)
    })

    usePinchForZoom(htmlContainerRef, pinchZoomCallback)

    useKeysForViewPort(
        htmlContainerRef,
        (down: boolean) => {
            const currentLengthSeconds = viewPortRef.value.lengthSeconds
            const nextLengthSeconds = currentLengthSeconds * (down ? 0.9 : 1.1)
            updateViewPort(undefined, nextLengthSeconds)
        },
        (left: boolean) => {
            const currentSeconds = viewPortRef.value.startSeconds
            const currentLength = viewPortRef.value.lengthSeconds
            const nextSeconds = currentSeconds + ((left ? -1 : 1) * currentLength) / 10
            updateViewPort(nextSeconds, undefined)
        },
    )

    useViewPortDrag(
        htmlContainerRef,
        (nextSeconds) => updateViewPort(nextSeconds, undefined),
        () => viewPortRef.value.startSeconds,
        () => viewPortRef.value.lengthSeconds,
    )

    try {
        await diContainer.init(htmlContainerRef.value)
    } catch (error) {
        if (error instanceof ContainerDestroyedDuringInitError) {
            return
        }
        throw error
    }
    if (!diContainer) {
        return
    }
    updateViewPort(viewPortRef.value.startSeconds, viewPortRef.value.lengthSeconds)
    bindPerformanceMetrics(diContainer.eventMediator)
})

function getInitialTheme() {
    return themeManager.CurrentTheme
}

function applyTheme(theme: ThemeName) {
    themeManager.setTheme(theme)
    diContainer?.eventMediator.publish(new ChangeThemeCommand(theme))
}

function buildAnnotationsTree(): AnnotationNode[] {
    const channelNodes: ChannelAnnotationNode[] =
        props.signalSourcesManager.allSignalsBuildData.map(
            (signal) =>
                new ChannelAnnotationNode(
                    channelIdPrefix + signal.label,
                    signal.label,
                    new ColorProperty('#ef4444'),
                    new ShapeProperty('rectangle'),
                    diContainer!.eventMediator,
                ),
        )

    const channelsRoot: RootAnnotationNode = new RootAnnotationNode(
        channelsRootId,
        channelsGroupLabel,
        channelNodes,
        new ColorProperty('#334155'),
        new ShapeProperty('rectangle'),
    )
    return [channelsRoot]
}

onBeforeUnmount(() => {
    const container = diContainer
    diContainer = null
    if (container) {
        void container.destroy().catch((error) => {
            console.error('Failed to destroy plot container', error)
        })
    }
})

async function updateViewPort(startSeconds?: number, lengthSeconds?: number) {
    const nextViewPort = clampViewPort(
        {
            startSeconds:
                startSeconds === undefined ? viewPortRef.value.startSeconds : startSeconds,
            lengthSeconds:
                lengthSeconds === undefined ? viewPortRef.value.lengthSeconds : lengthSeconds,
        },
        signalsLargestDurationSeconds,
    )
    viewPortRef.value = nextViewPort
    await diContainer?.eventMediator.publish(new ChangeViewPortCommand(nextViewPort))
}

function applyViewPort(nextViewPort: ViewPort) {
    updateViewPort(nextViewPort.startSeconds, nextViewPort.lengthSeconds)
}

function zoomIn() {
    applyViewPort(
        zoomViewPortAtCentre(
            viewPortRef.value,
            ZOOM_IN_BUTTON_FACTOR,
            signalsLargestDurationSeconds,
        ),
    )
}

function zoomOut() {
    applyViewPort(
        zoomViewPortAtCentre(
            viewPortRef.value,
            ZOOM_OUT_BUTTON_FACTOR,
            signalsLargestDurationSeconds,
        ),
    )
}

function resetViewPort() {
    updateViewPort(INITIAL_VIEW_PORT_START_SECONDS, INITIAL_VIEW_PORT_LENGTH_SECONDS)
}

async function updateViewPortFromSlider(viewPort: SliderViewPort) {
    await updateViewPort(viewPort.currentPositionSeconds, viewPort.lengthSeconds)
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
    <div class="plot__container" @pointerdown="handleSelectionPointerDown"
        @dblclick="handleDoubleClickSelection">
        <SettingsComponent :trees="settingsTrees" @update:choice="updateSettingChoice">
        </SettingsComponent>
        <AnnotationsComponent
            v-if="showAnnotationsPanel"
            :annotations="annotationsTree"
        ></AnnotationsComponent>
        <div class="plot__frame">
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
            v-if="showMetricsPanel"
        ></MetricsComponent>
    </div>
</template>

<style scoped>
.plot__container {
    display: flex;
    flex-direction: column;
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
