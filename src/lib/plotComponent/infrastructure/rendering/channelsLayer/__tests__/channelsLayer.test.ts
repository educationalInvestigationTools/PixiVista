// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { GridLayer } from '@/infrastructure/rendering/gridLayer/gridLayer'
import { ChannelLayer } from '@/plotComponent/infrastructure/rendering/channelLayer/channelLayer'
import { ChannelsLayer } from '@/plotComponent/infrastructure/rendering/channelsLayer/channelsLayer'

function labelSides(layer: ChannelsLayer, label: string): number {
    const channel = layer.getByLabel(label)!
    const gridLayer = channel.Children[1] as GridLayer
    return gridLayer.Children.length
}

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

describe('ChannelsLayer layout', () => {
    it('updates size and position in a single pass per channel', () => {
        const layer = new ChannelsLayer()
        layer.addChannels(['a', 'b'])
        const updateSize = vi.spyOn(ChannelLayer.prototype, 'updateSize')

        layer.updateLayout({ width: 100, height: 80 }, { x: 5, y: 0 })

        expect(updateSize).toHaveBeenCalledTimes(2)
        updateSize.mockRestore()

        const first = layer.getByLabel('a')!
        const second = layer.getByLabel('b')!
        expect(first.layoutDesign.width).toBe(98)
        expect(first.layoutDesign.height).toBe(40)
        expect(first.layoutDesign.y).toBe(0)
        expect(second.layoutDesign.y).toBe(40)
    })

    it('does not resize channels when only the position changes', () => {
        const layer = new ChannelsLayer()
        layer.addChannels(['a', 'b'])
        layer.updateLayout({ width: 100, height: 80 }, { x: 5, y: 0 })
        const updateSize = vi.spyOn(ChannelLayer.prototype, 'updateSize')

        layer.updatePosition({ x: 12, y: 0 })

        expect(updateSize).not.toHaveBeenCalled()
        updateSize.mockRestore()
        expect(layer.layoutDesign.x).toBe(12)
    })

    it('moves the down labels to the new last channel only', () => {
        const layer = new ChannelsLayer()
        layer.addChannels(['a', 'b'])
        layer.updateLayout({ width: 100, height: 80 }, { x: 0, y: 0 })
        expect(labelSides(layer, 'b')).toBe(2)
        expect(labelSides(layer, 'a')).toBe(1)

        layer.applyVisibilityChanges(new Map([['b', false]]))
        layer.updateLayout({ width: 100, height: 80 }, { x: 0, y: 0 })

        expect(labelSides(layer, 'a')).toBe(2)

        layer.applyVisibilityChanges(new Map([['c', true]]))
        layer.updateLayout({ width: 100, height: 80 }, { x: 0, y: 0 })

        expect(labelSides(layer, 'a')).toBe(1)
        expect(labelSides(layer, 'c')).toBe(2)
    })
})
