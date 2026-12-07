// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { ChannelsLayer } from '@/plotComponent/infrastructure/rendering/channelsLayer/channelsLayer'

describe('ChannelsLayer visibility changes', () => {
    it('adds and removes channels when applied', () => {
        const layer = new ChannelsLayer()

        expect(
            layer.applyVisibilityChanges(
                new Map([
                    ['a', true],
                    ['b', true],
                ]),
            ),
        ).toBe(true)
        expect(layer.getByLabel('a')).toBeDefined()
        expect(layer.getByLabel('b')).toBeDefined()

        expect(layer.applyVisibilityChanges(new Map([['a', false]]))).toBe(true)
        expect(layer.getByLabel('a')).toBeUndefined()
        expect(layer.getByLabel('b')).toBeDefined()
    })

    it('reports no change when the requested state is already applied', () => {
        const layer = new ChannelsLayer()
        layer.applyVisibilityChanges(new Map([['a', true]]))

        expect(
            layer.applyVisibilityChanges(
                new Map([
                    ['a', true],
                    ['b', false],
                ]),
            ),
        ).toBe(false)
    })

    it('uses the last requested state for each label', () => {
        const layer = new ChannelsLayer()
        const changes = new Map<string, boolean>()
        changes.set('a', true)
        changes.set('b', true)
        changes.set('a', false)

        expect(layer.applyVisibilityChanges(changes)).toBe(true)
        expect(layer.getByLabel('a')).toBeUndefined()
        expect(layer.getByLabel('b')).toBeDefined()
    })
})
