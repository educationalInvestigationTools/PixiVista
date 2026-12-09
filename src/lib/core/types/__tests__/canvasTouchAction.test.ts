import { describe, expect, it } from 'vitest'
import {
    AUTO_CANVAS_TOUCH_ACTION,
    CANVAS_TOUCH_ACTIONS,
    PAN_Y_CANVAS_TOUCH_ACTION,
    resolveViewportTouchAction,
} from '@/core/types/canvasTouchAction'

describe('canvas touch actions', () => {
    it('keeps the CSS values in one declaration', () => {
        expect(CANVAS_TOUCH_ACTIONS).toEqual({
            AUTO: 'auto',
            NONE: 'none',
            PAN_X: 'pan-x',
            PAN_Y: 'pan-y',
        })
    })

    it('uses auto while the visual viewport is scaled', () => {
        expect(resolveViewportTouchAction(true)).toBe(AUTO_CANVAS_TOUCH_ACTION)
        expect(resolveViewportTouchAction(false)).toBe(PAN_Y_CANVAS_TOUCH_ACTION)
    })
})
