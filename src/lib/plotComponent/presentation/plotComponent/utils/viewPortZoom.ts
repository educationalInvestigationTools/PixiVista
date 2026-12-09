import { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
} from '@/plotComponent/domain/initialViewPort'

export {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
} from '@/plotComponent/domain/initialViewPort'

export const MIN_VIEW_PORT_LENGTH_SECONDS = 0.5
export const MAX_VIEW_PORT_LENGTH_SECONDS = 60
export const MIN_VIEW_PORT_START_SECONDS = INITIAL_VIEW_PORT_START_SECONDS
export const VIEW_PORT_TOLERANCE_SECONDS = 1e-6
export const MIN_ANCHOR_FRACTION = 0
export const MAX_ANCHOR_FRACTION = 1
export const CENTRE_ANCHOR_FRACTION = 0.5

export const WHEEL_ZOOM_SENSITIVITY = 0.0015
export const WHEEL_DELTA_CLAMP_PIXELS = 120
export const WHEEL_LINE_HEIGHT_PIXELS = 16
export const WHEEL_DELTA_MODE_PIXEL = 0
export const WHEEL_DELTA_MODE_LINE = 1
export const WHEEL_DELTA_MODE_PAGE = 2
export const MIN_WHEEL_ZOOM_FACTOR = 0.75
export const MAX_WHEEL_ZOOM_FACTOR = 1.35

export const ZOOM_OUT_BUTTON_FACTOR = 1.25
export const ZOOM_IN_BUTTON_FACTOR = 1 / ZOOM_OUT_BUTTON_FACTOR

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value))
}

function maximumStartSeconds(durationSeconds: number, lengthSeconds: number): number {
    return Math.max(MIN_VIEW_PORT_START_SECONDS, durationSeconds - lengthSeconds)
}

export function clampAnchorFraction(fraction: number): number {
    return clamp(fraction, MIN_ANCHOR_FRACTION, MAX_ANCHOR_FRACTION)
}

export function normalizeWheelDelta(
    deltaY: number,
    deltaMode: number,
    pageHeightPixels: number,
): number {
    if (!Number.isFinite(deltaY)) {
        throw new Error(`Wheel delta must be finite, received ${deltaY}`)
    }
    if (!Number.isFinite(pageHeightPixels)) {
        throw new Error(`Page height must be finite, received ${pageHeightPixels}`)
    }

    let normalizedDelta: number
    switch (deltaMode) {
        case WHEEL_DELTA_MODE_PIXEL:
            normalizedDelta = deltaY
            break
        case WHEEL_DELTA_MODE_LINE:
            normalizedDelta = deltaY * WHEEL_LINE_HEIGHT_PIXELS
            break
        case WHEEL_DELTA_MODE_PAGE:
            normalizedDelta = deltaY * pageHeightPixels
            break
        default:
            throw new Error(`Unsupported wheel delta mode: ${deltaMode}`)
    }

    if (!Number.isFinite(normalizedDelta)) {
        throw new Error(`Normalized wheel delta must be finite, received ${normalizedDelta}`)
    }

    return clamp(normalizedDelta, -WHEEL_DELTA_CLAMP_PIXELS, WHEEL_DELTA_CLAMP_PIXELS)
}

export function wheelZoomFactor(normalizedDeltaPixels: number): number | null {
    if (!Number.isFinite(normalizedDeltaPixels)) {
        throw new Error(`Normalized wheel delta must be finite, received ${normalizedDeltaPixels}`)
    }
    if (normalizedDeltaPixels === 0) {
        return null
    }

    return clamp(
        Math.exp(-normalizedDeltaPixels * WHEEL_ZOOM_SENSITIVITY),
        MIN_WHEEL_ZOOM_FACTOR,
        MAX_WHEEL_ZOOM_FACTOR,
    )
}

export function clampViewPort(viewPort: ViewPort, durationSeconds: number): ViewPort {
    const lengthSeconds = clamp(
        viewPort.lengthSeconds,
        MIN_VIEW_PORT_LENGTH_SECONDS,
        MAX_VIEW_PORT_LENGTH_SECONDS,
    )
    const startSeconds = clamp(
        viewPort.startSeconds,
        MIN_VIEW_PORT_START_SECONDS,
        maximumStartSeconds(durationSeconds, lengthSeconds),
    )

    return new ViewPort(startSeconds, lengthSeconds)
}

export function zoomViewPortAt(
    viewPort: ViewPort,
    factor: number,
    anchorFraction: number,
    durationSeconds: number,
): ViewPort {
    const fraction = clampAnchorFraction(anchorFraction)
    const anchorTimeSeconds = viewPort.startSeconds + fraction * viewPort.lengthSeconds
    const lengthSeconds = clamp(
        viewPort.lengthSeconds * factor,
        MIN_VIEW_PORT_LENGTH_SECONDS,
        MAX_VIEW_PORT_LENGTH_SECONDS,
    )
    const startSeconds = clamp(
        anchorTimeSeconds - fraction * lengthSeconds,
        MIN_VIEW_PORT_START_SECONDS,
        maximumStartSeconds(durationSeconds, lengthSeconds),
    )

    return new ViewPort(startSeconds, lengthSeconds)
}

export function zoomViewPortAtCentre(
    viewPort: ViewPort,
    factor: number,
    durationSeconds: number,
): ViewPort {
    return zoomViewPortAt(viewPort, factor, CENTRE_ANCHOR_FRACTION, durationSeconds)
}

export function isInitialViewPort(viewPort: ViewPort): boolean {
    return (
        Math.abs(viewPort.startSeconds - INITIAL_VIEW_PORT_START_SECONDS) <=
            VIEW_PORT_TOLERANCE_SECONDS &&
        Math.abs(viewPort.lengthSeconds - INITIAL_VIEW_PORT_LENGTH_SECONDS) <=
            VIEW_PORT_TOLERANCE_SECONDS
    )
}

export function canZoomIn(lengthSeconds: number): boolean {
    return lengthSeconds > MIN_VIEW_PORT_LENGTH_SECONDS + VIEW_PORT_TOLERANCE_SECONDS
}

export function canZoomOut(lengthSeconds: number): boolean {
    return lengthSeconds < MAX_VIEW_PORT_LENGTH_SECONDS - VIEW_PORT_TOLERANCE_SECONDS
}
