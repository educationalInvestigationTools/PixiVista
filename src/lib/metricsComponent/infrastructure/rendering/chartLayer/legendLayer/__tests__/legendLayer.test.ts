// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SizeData } from '@/core/types/sizeData'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { LegendLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayer'
import {
    LEGEND_SWATCH_HEIGHT,
    LEGEND_SWATCH_WIDTH,
} from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayout'
import type { LegendItem } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/types/legendItem'
import { Graphics, Text } from 'pixi.js'

class FakeMeasurement implements FontSizeMeasurementPort {
    measure(text: string, fontSize: number): SizeData {
        return {
            width: text.length * fontSize * 0.6,
            height: fontSize * 1.2,
        }
    }
}

function buildItems(): LegendItem[] {
    return [
        { id: 'raw', label: 'Raw', color: '#34d399', valueText: '58.0' },
        { id: 'average', label: 'Average', color: '#38bdf8', valueText: '57.9' },
    ]
}

function buildLayer() {
    const layer = new LegendLayer('FPS', new FakeMeasurement())
    layer.updateItems(buildItems())
    layer.updateSize({ width: 400, height: 36 })
    const result = layer.measure({
        availableWidth: 400,
        titleRowHeight: 20,
        maxExtraHeight: 100,
    })
    return { layer, result }
}

function textChildren(layer: LegendLayer): Text[] {
    return layer.container.children.filter((child): child is Text => child instanceof Text)
}

describe('LegendLayer rendering', () => {
    it('creates a title and a label/value pair per item', () => {
        const { layer, result } = buildLayer()

        layer.Draw()

        expect(result.mode).toBe('inline')
        const texts = textChildren(layer)
        expect(texts).toHaveLength(5)
        expect(texts.map((text) => text.text)).toEqual(['FPS', 'Raw', 'Average', '58.0', '57.9'])
    })

    it('draws a 16x2 swatch per item', () => {
        const { layer } = buildLayer()
        const graphics = layer.container.children[0] as Graphics
        const rect = vi.spyOn(graphics, 'rect')
        const fill = vi.spyOn(graphics, 'fill')

        layer.Draw()

        const firstSwatch = layer.layoutDesign.ItemGeometry[0]!.swatch
        expect(rect).toHaveBeenCalledTimes(2)
        expect(rect).toHaveBeenNthCalledWith(
            1,
            firstSwatch.x,
            firstSwatch.y,
            LEGEND_SWATCH_WIDTH,
            LEGEND_SWATCH_HEIGHT,
        )
        expect(fill).toHaveBeenNthCalledWith(1, { color: '#34d399', alpha: 1 })
        expect(fill).toHaveBeenNthCalledWith(2, { color: '#38bdf8', alpha: 1 })
    })

    it('places the title at the header origin and the items in the same row', () => {
        const { layer } = buildLayer()

        layer.Draw()

        const [title, rawLabel, , rawValue] = textChildren(layer)
        const geometry = layer.layoutDesign.ItemGeometry
        expect(title!.x).toBe(0)
        expect(title!.y).toBeGreaterThanOrEqual(0)
        expect(rawLabel!.x).toBe(geometry[0]!.label.x)
        expect(rawLabel!.y).toBe(geometry[0]!.label.y)
        expect(rawValue!.x).toBe(geometry[0]!.value.x)
    })

    it('renders the em dash passed by the chart layer', () => {
        const layer = new LegendLayer('Time (ms)', new FakeMeasurement())
        layer.updateItems([{ id: 'input', label: 'Input', color: '#f472b6', valueText: '—' }])
        layer.updateSize({ width: 400, height: 20 })
        layer.measure({
            availableWidth: 400,
            titleRowHeight: 20,
            maxExtraHeight: 100,
        })

        layer.Draw()

        const texts = textChildren(layer)
        expect(texts.map((text) => text.text)).toEqual(['Time (ms)', 'Input', '—'])
    })
})

describe('LegendLayer value updates', () => {
    it('updates values without reflowing or recreating the text nodes', () => {
        const { layer } = buildLayer()
        layer.Draw()
        const before = textChildren(layer)
        const beforeGeometry = layer.layoutDesign.ItemGeometry.map((item) => ({ ...item }))

        layer.updateValues(['59.8', '58.2'])
        layer.Draw()

        const after = textChildren(layer)
        expect(after).toHaveLength(before.length)
        before.forEach((text, index) => expect(after[index]).toBe(text))
        expect(after[3]!.text).toBe('59.8')
        expect(after[4]!.text).toBe('58.2')
        expect(layer.layoutDesign.ItemGeometry).toEqual(beforeGeometry)
    })

    it('does not redraw when the values did not change', () => {
        const { layer } = buildLayer()
        layer.Draw()
        const graphics = layer.container.children[0] as Graphics
        const clear = vi.spyOn(graphics, 'clear')

        layer.updateValues(['58.0', '57.9'])
        layer.Draw()

        expect(clear).not.toHaveBeenCalled()
    })

    it('rejects a value count that does not match the item count', () => {
        const { layer } = buildLayer()

        expect(() => layer.updateValues(['58.0'])).toThrow(/Expected 2 legend values/)
    })
})
