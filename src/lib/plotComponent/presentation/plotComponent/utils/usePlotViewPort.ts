import { ChangeViewPortCommand } from '@/plotComponent/application/commands/changeViewPortCommand'
import type { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
    ZOOM_IN_BUTTON_FACTOR,
    ZOOM_OUT_BUTTON_FACTOR,
    canZoomIn as canZoomInViewPort,
    canZoomOut as canZoomOutViewPort,
    clampViewPort,
    isInitialViewPort,
    zoomViewPortAt,
    zoomViewPortAtCentre,
} from '@/plotComponent/presentation/plotComponent/utils/viewPortZoom'
import type { SliderViewPort } from '@/presentation/sliderComponent/types'
import type { EventMediator } from '@/utils/eventMediator'
import { computed, ref, type Ref } from 'vue'

type UsePlotViewPortOptions = {
    durationSeconds: number
    getEventMediator: () => EventMediator | null
}

export function usePlotViewPort({ durationSeconds, getEventMediator }: UsePlotViewPortOptions) {
    const viewPortRef: Ref<ViewPort> = ref({
        startSeconds: INITIAL_VIEW_PORT_START_SECONDS,
        lengthSeconds: INITIAL_VIEW_PORT_LENGTH_SECONDS,
    })

    const canZoomIn = computed(() => canZoomInViewPort(viewPortRef.value.lengthSeconds))
    const canZoomOut = computed(() => canZoomOutViewPort(viewPortRef.value.lengthSeconds))
    const resetDisabled = computed(() => isInitialViewPort(viewPortRef.value))

    async function updateViewPort(startSeconds?: number, lengthSeconds?: number) {
        const nextViewPort = clampViewPort(
            {
                startSeconds:
                    startSeconds === undefined ? viewPortRef.value.startSeconds : startSeconds,
                lengthSeconds:
                    lengthSeconds === undefined ? viewPortRef.value.lengthSeconds : lengthSeconds,
            },
            durationSeconds,
        )
        viewPortRef.value = nextViewPort
        await getEventMediator()?.publish(new ChangeViewPortCommand(nextViewPort))
    }

    function applyViewPort(nextViewPort: ViewPort) {
        return updateViewPort(nextViewPort.startSeconds, nextViewPort.lengthSeconds)
    }

    function zoomIn() {
        void applyViewPort(
            zoomViewPortAtCentre(viewPortRef.value, ZOOM_IN_BUTTON_FACTOR, durationSeconds),
        )
    }

    function zoomOut() {
        void applyViewPort(
            zoomViewPortAtCentre(viewPortRef.value, ZOOM_OUT_BUTTON_FACTOR, durationSeconds),
        )
    }

    function resetViewPort() {
        void updateViewPort(INITIAL_VIEW_PORT_START_SECONDS, INITIAL_VIEW_PORT_LENGTH_SECONDS)
    }

    function updateViewPortFromSlider(sliderViewPort: SliderViewPort) {
        return updateViewPort(sliderViewPort.currentPositionSeconds, sliderViewPort.lengthSeconds)
    }

    function zoomAt(factor: number, anchorFraction: number) {
        return applyViewPort(
            zoomViewPortAt(viewPortRef.value, factor, anchorFraction, durationSeconds),
        )
    }

    function zoomByFactor(factor: number) {
        return updateViewPort(undefined, viewPortRef.value.lengthSeconds * factor)
    }

    function panByFraction(fraction: number) {
        return updateViewPort(
            viewPortRef.value.startSeconds + fraction * viewPortRef.value.lengthSeconds,
            undefined,
        )
    }

    function syncViewPort() {
        return updateViewPort(viewPortRef.value.startSeconds, viewPortRef.value.lengthSeconds)
    }

    return {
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
    }
}
