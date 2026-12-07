// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SizeData } from '@/core/types/sizeData'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import {
    LEGEND_ITEM_FONT_SIZE,
    LEGEND_ITEM_GAP,
    LEGEND_LABEL_VALUE_GAP,
    LEGEND_MIN_ITEM_FONT_SIZE,
    LEGEND_ROW_GAP,
    LEGEND_STACKED_BOTTOM_GAP,
    LEGEND_STACKED_TOP_GAP,
    LEGEND_SWATCH_HEIGHT,
    LEGEND_SWATCH_LABEL_GAP,
    LEGEND_SWATCH_WIDTH,
    LEGEND_TITLE_ITEM_GAP,
    LegendLayout,
} from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayout'
import type { LegendItem } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/types/legendItem'

/**
 * Deterministic measurement: every glyph is 0.6 em wide and 1.2 em tall.
 * Keeping it in the test makes the layout assertions independent from the
 * browser text metrics.
 */
class FakeMeasurement implements FontSizeMeasurementPort {
    calls: { text: string; fontSize: number }[] = []

    measure(text: string, fontSize: number): SizeData {
        this.calls.push({ text, fontSize })
        return {
            width: text.length * fontSize * 0.6,
            height: fontSize * 1.2,
        }
    }
}

function buildItems(values: readonly string[] = ['58.0', '57.9']): LegendItem[] {
    return [
        { id: 'raw', label: 'Raw', color: '#34d399', valueText: values[0] ?? '58.0' },
        {
            id: 'average',
            label: 'Average',
            color: '#38bdf8',
            valueText: values[1] ?? '57.9',
        },
    ]
}

function buildLayout(
    items: LegendItem[] = buildItems(),
    title = 'FPS',
): { layout: LegendLayout; measurement: FakeMeasurement } {
    const measurement = new FakeMeasurement()
    const layout = new LegendLayout(measurement)
    layout.setTitle(title)
    layout.setItems(items)
    return { layout, measurement }
}

const TITLE_ROW_HEIGHT = 20

describe('LegendLayout inline mode', () => {
    it('keeps the items in the title row when they fit', () => {
        const { layout } = buildLayout()

        const result = layout.measure({
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 0,
        })

        expect(result).toEqual({
            mode: 'inline',
            fontSize: LEGEND_ITEM_FONT_SIZE,
            extraHeight: 0,
            rowCount: 1,
        })
        expect(layout.Mode).toBe('inline')
        expect(layout.ExtraHeight).toBe(0)
        expect(layout.TitlePosition.x).toBe(0)
    })

    it('right-aligns the last item and leaves a gap after the title', () => {
        const { layout } = buildLayout()
        layout.measure({
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 0,
        })

        const geometry = layout.ItemGeometry
        const lastItem = geometry[geometry.length - 1]!
        const firstItem = geometry[0]!

        expect(lastItem.x + lastItem.width).toBeCloseTo(400)
        expect(firstItem.x).toBeGreaterThan(LEGEND_TITLE_ITEM_GAP)
    })

    it('places the swatch, label and value in the documented order', () => {
        const { layout } = buildLayout()
        layout.measure({
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 0,
        })

        const item = layout.ItemGeometry[0]!
        const swatchEnd = item.swatch.x + LEGEND_SWATCH_WIDTH

        expect(item.label.x).toBe(swatchEnd + LEGEND_SWATCH_LABEL_GAP)
        expect(item.value.x).toBeGreaterThan(item.label.x)
        expect(item.value.width).toBe(layout.ValueColumnWidth)
        expect(item.width).toBeCloseTo(
            LEGEND_SWATCH_WIDTH +
                LEGEND_SWATCH_LABEL_GAP +
                item.label.width +
                LEGEND_LABEL_VALUE_GAP +
                item.value.width,
        )
    })
})

describe('LegendLayout stacked fallback', () => {
    it('moves the items below the title when they do not fit inline', () => {
        const { layout } = buildLayout()

        const result = layout.measure({
            availableWidth: 150,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })

        expect(result.mode).toBe('stacked')
        expect(result.rowCount).toBe(2)
        expect(result.fontSize).toBe(LEGEND_ITEM_FONT_SIZE)
        expect(result.extraHeight).toBeGreaterThan(0)

        const firstItem = layout.ItemGeometry[0]!
        const secondItem = layout.ItemGeometry[1]!
        expect(firstItem.x).toBe(0)
        expect(secondItem.x).toBe(0)
        expect(firstItem.swatch.y).toBeGreaterThanOrEqual(TITLE_ROW_HEIGHT)
        expect(secondItem.swatch.y).toBeGreaterThan(firstItem.swatch.y)
    })

    it('reports exactly the measured legend height', () => {
        const { layout } = buildLayout()
        const result = layout.measure({
            availableWidth: 150,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })

        const textHeight = LEGEND_ITEM_FONT_SIZE * 1.2
        const rowHeight = Math.max(textHeight, LEGEND_SWATCH_HEIGHT)
        const expectedHeight =
            LEGEND_STACKED_TOP_GAP +
            result.rowCount * rowHeight +
            (result.rowCount - 1) * LEGEND_ROW_GAP +
            LEGEND_STACKED_BOTTOM_GAP

        expect(result.extraHeight).toBeCloseTo(expectedHeight)
        expect(layout.ExtraHeight).toBeCloseTo(expectedHeight)
    })

    it('keeps items separated by the documented gap', () => {
        const { layout } = buildLayout()
        layout.measure({
            availableWidth: 250,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })

        const firstItem = layout.ItemGeometry[0]!
        const secondItem = layout.ItemGeometry[1]!
        expect(layout.Mode).toBe('stacked')
        expect(layout.RowCount).toBe(1)
        expect(secondItem.x).toBeCloseTo(firstItem.width + LEGEND_ITEM_GAP)
    })

    it('does not shrink when the rows fit the height budget', () => {
        const { layout } = buildLayout()

        const result = layout.measure({
            availableWidth: 150,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 40,
        })

        expect(result.mode).toBe('stacked')
        expect(result.fontSize).toBe(LEGEND_ITEM_FONT_SIZE)
    })

    it('shrinks the item font before accepting more height', () => {
        const { layout } = buildLayout()

        const result = layout.measure({
            availableWidth: 150,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 3,
        })

        expect(result.mode).toBe('stacked')
        expect(result.fontSize).toBe(LEGEND_MIN_ITEM_FONT_SIZE)
        expect(layout.ItemFontSize).toBe(LEGEND_MIN_ITEM_FONT_SIZE)
    })
})

describe('LegendLayout value stability', () => {
    it('uses a fixed value column width regardless of the digits', () => {
        const { layout } = buildLayout()
        const config = {
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        }
        layout.measure(config)
        const initialGeometry = layout.ItemGeometry.map((item) => ({ ...item }))
        const initialValueWidth = layout.ValueColumnWidth

        layout.updateValues(['9.9', '1000.0'])
        layout.measure(config)

        expect(layout.ValueColumnWidth).toBe(initialValueWidth)
        expect(layout.ItemGeometry).toEqual(initialGeometry)
    })

    it('updates values without re-measuring the text', () => {
        const { layout, measurement } = buildLayout()
        layout.measure({
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })
        measurement.calls.length = 0

        expect(layout.updateValues(['59.8', '58.1'])).toBe(true)

        expect(measurement.calls).toHaveLength(0)
        expect(layout.Items.map((item) => item.valueText)).toEqual(['59.8', '58.1'])
    })

    it('reports no change when the values are identical', () => {
        const { layout } = buildLayout()
        layout.measure({
            availableWidth: 400,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })

        expect(layout.updateValues(['58.0', '57.9'])).toBe(false)
    })

    it('rejects a value count that does not match the item count', () => {
        const { layout } = buildLayout()

        expect(() => layout.updateValues(['58.0'])).toThrow(/Expected 2 legend values/)
    })
})

describe('LegendLayout empty state', () => {
    it('reports no extra height without items', () => {
        const { layout } = buildLayout([], 'FPS')

        const result = layout.measure({
            availableWidth: 100,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 0,
        })

        expect(result).toEqual({
            mode: 'inline',
            fontSize: LEGEND_ITEM_FONT_SIZE,
            extraHeight: 0,
            rowCount: 0,
        })
        expect(layout.ItemGeometry).toEqual([])
    })

    it('keeps a single item inline when only the title and the item fit', () => {
        const { layout } = buildLayout([
            { id: 'frame', label: 'Frame', color: '#f59e0b', valueText: '16.9' },
        ])

        const result = layout.measure({
            availableWidth: 160,
            titleRowHeight: TITLE_ROW_HEIGHT,
            maxExtraHeight: 100,
        })

        expect(result.mode).toBe('inline')
        expect(result.rowCount).toBe(1)
    })
})
