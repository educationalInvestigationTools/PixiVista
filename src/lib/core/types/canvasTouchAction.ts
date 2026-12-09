export const CANVAS_TOUCH_ACTIONS = {
    AUTO: 'auto',
    NONE: 'none',
    PAN_X: 'pan-x',
    PAN_Y: 'pan-y',
} as const

export type CanvasTouchAction =
    (typeof CANVAS_TOUCH_ACTIONS)[keyof typeof CANVAS_TOUCH_ACTIONS]

export const AUTO_CANVAS_TOUCH_ACTION = CANVAS_TOUCH_ACTIONS.AUTO
export const PAN_Y_CANVAS_TOUCH_ACTION = CANVAS_TOUCH_ACTIONS.PAN_Y

export function resolveViewportTouchAction(isScaled: boolean): CanvasTouchAction {
    return isScaled ? AUTO_CANVAS_TOUCH_ACTION : PAN_Y_CANVAS_TOUCH_ACTION
}
