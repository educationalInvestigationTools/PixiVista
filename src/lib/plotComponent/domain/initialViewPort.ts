import { ViewPort } from '@/plotComponent/application/types/viewPort'

export const INITIAL_VIEW_PORT_START_SECONDS = 0
export const INITIAL_VIEW_PORT_LENGTH_SECONDS = 10

export function createInitialViewPort(): ViewPort {
    return new ViewPort(INITIAL_VIEW_PORT_START_SECONDS, INITIAL_VIEW_PORT_LENGTH_SECONDS)
}
