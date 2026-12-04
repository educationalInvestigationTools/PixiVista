import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import {
    DEFAULT_PLATFORM_MODIFIER_LABEL,
    MAC_PLATFORM_MODIFIER_LABEL,
    detectPlatform,
    isZoomWheelGesture,
    modifierLabelForPlatform,
} from '../zoomModifiers'

describe('detectPlatform', () => {
    it('prefers the user agent data platform', () => {
        assert.equal(
            detectPlatform({ userAgentData: { platform: 'macOS' }, platform: 'Win32' }),
            'macOS',
        )
    })

    it('falls back to the legacy platform when user agent data is absent or empty', () => {
        assert.equal(detectPlatform({ platform: 'MacIntel' }), 'MacIntel')
        assert.equal(
            detectPlatform({ userAgentData: {}, platform: 'Linux x86_64' }),
            'Linux x86_64',
        )
    })

    it('returns undefined when no platform is available', () => {
        assert.equal(detectPlatform({}), undefined)
        assert.equal(detectPlatform({ userAgentData: {} }), undefined)
    })
})

describe('modifierLabelForPlatform', () => {
    it('uses the command glyph on Mac platforms', () => {
        assert.equal(modifierLabelForPlatform('MacIntel'), MAC_PLATFORM_MODIFIER_LABEL)
        assert.equal(modifierLabelForPlatform('macOS'), MAC_PLATFORM_MODIFIER_LABEL)
    })

    it('uses Ctrl elsewhere and when the platform is unknown', () => {
        assert.equal(modifierLabelForPlatform('Win32'), DEFAULT_PLATFORM_MODIFIER_LABEL)
        assert.equal(modifierLabelForPlatform(''), DEFAULT_PLATFORM_MODIFIER_LABEL)
        assert.equal(modifierLabelForPlatform(undefined), DEFAULT_PLATFORM_MODIFIER_LABEL)
    })

    it('maps a detected Mac platform to the command glyph', () => {
        assert.equal(
            modifierLabelForPlatform(detectPlatform({ userAgentData: { platform: 'macOS' } })),
            MAC_PLATFORM_MODIFIER_LABEL,
        )
        assert.equal(
            modifierLabelForPlatform(detectPlatform({ platform: 'Win32' })),
            DEFAULT_PLATFORM_MODIFIER_LABEL,
        )
    })
})

describe('isZoomWheelGesture', () => {
    it('accepts Ctrl and Meta modified wheels', () => {
        assert.equal(isZoomWheelGesture({ ctrlKey: true, metaKey: false }), true)
        assert.equal(isZoomWheelGesture({ ctrlKey: false, metaKey: true }), true)
    })

    it('rejects a plain wheel', () => {
        assert.equal(isZoomWheelGesture({ ctrlKey: false, metaKey: false }), false)
    })
})
