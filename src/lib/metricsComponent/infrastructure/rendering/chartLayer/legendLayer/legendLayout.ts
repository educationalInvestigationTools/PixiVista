import { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { Point2D } from '@/core/types/point2D'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { sharedTextMeasurement } from '@/infrastructure/rendering/labelLayer/utils/textMeasurement'
import type { LegendItem } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/types/legendItem'

export const LEGEND_TITLE_FONT_SIZE = 12
export const LEGEND_ITEM_FONT_SIZE = 10.5
// Documented floor for the automatic shrink. Below this the legend stops
// being readable, so extra rows are accepted instead.
export const LEGEND_MIN_ITEM_FONT_SIZE = 9
export const LEGEND_FONT_SHRINK_STEP = 0.5
export const LEGEND_ITEM_GAP = 18
export const LEGEND_TITLE_ITEM_GAP = 24
export const LEGEND_SWATCH_WIDTH = 16
export const LEGEND_SWATCH_HEIGHT = 2
export const LEGEND_SWATCH_LABEL_GAP = 6
export const LEGEND_LABEL_VALUE_GAP = 6
export const LEGEND_STACKED_TOP_GAP = 4
export const LEGEND_ROW_GAP = 2
export const LEGEND_STACKED_BOTTOM_GAP = 4
// Value digits change every frame. The value column is measured against a
// fixed template so it never reflows; `-`/`—` keep a gap-only column wide
// enough as well.
export const LEGEND_VALUE_PLACEHOLDER = '0000.0'
export const LEGEND_VALUE_GAP_TEXT = '—'

export type LegendMode = 'inline' | 'stacked'

export type LegendLayoutConfig = {
    availableWidth: number
    titleRowHeight: number
    /**
     * Extra height the legend may consume without pushing the plot below its
     * documented minimum. Only used to decide whether to shrink the legend
     * font; the legend still reports its exact measured height.
     */
    maxExtraHeight: number
}

export type LegendLayoutResult = {
    mode: LegendMode
    fontSize: number
    extraHeight: number
    rowCount: number
}

export type LegendItemGeometry = {
    x: number
    width: number
    textY: number
    swatch: Point2D
    label: Point2D & { width: number }
    value: Point2D & { width: number }
}

type PackedItem = {
    index: number
    x: number
    width: number
    row: number
}

type LegendPacking = {
    mode: LegendMode
    itemFontSize: number
    valueColumnWidth: number
    textHeight: number
    rowHeight: number
    rowCount: number
    extraHeight: number
    items: PackedItem[]
}

type LegendRow = {
    items: { index: number; width: number }[]
    width: number
}

export class LegendLayout extends LayoutDesign {
    private readonly measurementPort: FontSizeMeasurementPort
    private title = ''
    private items: LegendItem[] = []
    private titleWidth = 0
    private titleTextHeight = 0
    private titleRowHeight = 0
    private packing: LegendPacking = LegendLayout.buildEmptyPacking()
    private itemGeometry: LegendItemGeometry[] = []

    constructor(measurementPort: FontSizeMeasurementPort = sharedTextMeasurement) {
        super()
        this.measurementPort = measurementPort
    }

    get Title(): string {
        return this.title
    }

    get Items(): readonly LegendItem[] {
        return this.items
    }

    get Mode(): LegendMode {
        return this.packing.mode
    }

    get ItemFontSize(): number {
        return this.packing.itemFontSize
    }

    get TitleFontSize(): number {
        return LEGEND_TITLE_FONT_SIZE
    }

    get ValueColumnWidth(): number {
        return this.packing.valueColumnWidth
    }

    get RowCount(): number {
        return this.packing.rowCount
    }

    get ExtraHeight(): number {
        return this.packing.extraHeight
    }

    get TitleTextHeight(): number {
        return this.titleTextHeight
    }

    get ItemGeometry(): readonly LegendItemGeometry[] {
        return this.itemGeometry
    }

    get TitlePosition(): Point2D {
        return {
            x: 0,
            y: Math.max(0, (this.titleRowHeight - this.titleTextHeight) / 2),
        }
    }

    setTitle(title: string): void {
        this.title = title
    }

    setItems(items: readonly LegendItem[]): void {
        this.items = items.map((item) => ({ ...item }))
        // Item widths change with the labels, so any previous geometry is
        // stale until the next measure() call.
        this.itemGeometry = []
        this.packing = LegendLayout.buildEmptyPacking()
    }

    /**
     * Updates only the value strings. The fixed value column width means the
     * legend geometry stays valid, so nothing is re-measured and no item
     * reflows when digits change. Returns whether any value changed.
     */
    updateValues(values: readonly string[]): boolean {
        if (values.length !== this.items.length) {
            throw new Error(
                `Expected ${this.items.length} legend values, received ${values.length}`,
            )
        }
        let changed = false
        values.forEach((valueText, index) => {
            const item = this.items[index]!
            if (item.valueText === valueText) {
                return
            }
            item.valueText = valueText
            changed = true
        })
        return changed
    }

    measure(config: LegendLayoutConfig): LegendLayoutResult {
        const availableWidth = Math.max(0, config.availableWidth)
        this.titleRowHeight = Math.max(0, config.titleRowHeight)
        this.titleWidth = this.measureText(this.title, LEGEND_TITLE_FONT_SIZE).width
        this.titleTextHeight = this.measureText(this.title, LEGEND_TITLE_FONT_SIZE).height

        let fontSize = LEGEND_ITEM_FONT_SIZE
        let packing = this.pack(fontSize, availableWidth)
        while (
            packing.extraHeight > config.maxExtraHeight &&
            packing.mode === 'stacked' &&
            fontSize > LEGEND_MIN_ITEM_FONT_SIZE
        ) {
            fontSize = Math.max(LEGEND_MIN_ITEM_FONT_SIZE, fontSize - LEGEND_FONT_SHRINK_STEP)
            packing = this.pack(fontSize, availableWidth)
        }

        this.packing = packing
        this.itemGeometry = this.buildItemGeometry(availableWidth)
        return {
            mode: packing.mode,
            fontSize: packing.itemFontSize,
            extraHeight: packing.extraHeight,
            rowCount: packing.rowCount,
        }
    }

    private static buildEmptyPacking(): LegendPacking {
        return {
            mode: 'inline',
            itemFontSize: LEGEND_ITEM_FONT_SIZE,
            valueColumnWidth: 0,
            textHeight: 0,
            rowHeight: 0,
            rowCount: 0,
            extraHeight: 0,
            items: [],
        }
    }

    private pack(fontSize: number, availableWidth: number): LegendPacking {
        if (this.items.length === 0) {
            return LegendLayout.buildEmptyPacking()
        }

        const valueColumnWidth = this.measureValueColumnWidth(fontSize)
        const labelWidths = this.items.map((item) => this.measureText(item.label, fontSize).width)
        const textHeight = this.measureText(LEGEND_VALUE_PLACEHOLDER, fontSize).height
        const rowHeight = Math.max(textHeight, LEGEND_SWATCH_HEIGHT)
        const itemWidths = labelWidths.map(
            (labelWidth) =>
                LEGEND_SWATCH_WIDTH +
                LEGEND_SWATCH_LABEL_GAP +
                labelWidth +
                LEGEND_LABEL_VALUE_GAP +
                valueColumnWidth,
        )
        const itemsWidth =
            itemWidths.reduce((total, width) => total + width, 0) +
            LEGEND_ITEM_GAP * Math.max(0, this.items.length - 1)
        const inline = this.titleWidth + LEGEND_TITLE_ITEM_GAP + itemsWidth <= availableWidth

        if (inline) {
            let x = 0
            const items = itemWidths.map((width, index) => {
                const packedItem = { index, x, width, row: 0 }
                x += width + LEGEND_ITEM_GAP
                return packedItem
            })
            return {
                mode: 'inline',
                itemFontSize: fontSize,
                valueColumnWidth,
                textHeight,
                rowHeight,
                rowCount: 1,
                extraHeight: 0,
                items,
            }
        }

        const rows: LegendRow[] = []
        itemWidths.forEach((width, index) => {
            const currentRow = rows[rows.length - 1]
            if (currentRow === undefined) {
                rows.push({ items: [{ index, width }], width })
                return
            }
            const candidateWidth = currentRow.width + LEGEND_ITEM_GAP + width
            if (candidateWidth <= availableWidth) {
                currentRow.items.push({ index, width })
                currentRow.width = candidateWidth
                return
            }
            rows.push({ items: [{ index, width }], width })
        })

        const rowCount = rows.length
        const extraHeight =
            LEGEND_STACKED_TOP_GAP +
            rowCount * rowHeight +
            Math.max(0, rowCount - 1) * LEGEND_ROW_GAP +
            LEGEND_STACKED_BOTTOM_GAP

        const items: PackedItem[] = []
        rows.forEach((row, rowIndex) => {
            let x = 0
            for (const rowItem of row.items) {
                items.push({ index: rowItem.index, x, width: rowItem.width, row: rowIndex })
                x += rowItem.width + LEGEND_ITEM_GAP
            }
        })

        return {
            mode: 'stacked',
            itemFontSize: fontSize,
            valueColumnWidth,
            textHeight,
            rowHeight,
            rowCount,
            extraHeight,
            items,
        }
    }

    private measureValueColumnWidth(fontSize: number): number {
        return Math.max(
            this.measureText(LEGEND_VALUE_PLACEHOLDER, fontSize).width,
            this.measureText(LEGEND_VALUE_GAP_TEXT, fontSize).width,
        )
    }

    private buildItemGeometry(availableWidth: number): LegendItemGeometry[] {
        const packing = this.packing
        const geometry: LegendItemGeometry[] = []
        let inlineStartX = 0

        if (packing.mode === 'inline' && packing.items.length > 0) {
            const lastItem = packing.items[packing.items.length - 1]!
            const itemsWidth = lastItem.x + lastItem.width
            inlineStartX = Math.max(0, availableWidth - itemsWidth)
        }

        for (const packedItem of packing.items) {
            const rowTop =
                packing.mode === 'inline'
                    ? Math.max(0, (this.titleRowHeight - packing.rowHeight) / 2)
                    : this.titleRowHeight +
                      LEGEND_STACKED_TOP_GAP +
                      packedItem.row * (packing.rowHeight + LEGEND_ROW_GAP)
            const x = packing.mode === 'inline' ? inlineStartX + packedItem.x : packedItem.x
            const textY = rowTop + Math.max(0, (packing.rowHeight - packing.textHeight) / 2)
            const labelX = x + LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_LABEL_GAP
            const labelWidth =
                packedItem.width -
                LEGEND_SWATCH_WIDTH -
                LEGEND_SWATCH_LABEL_GAP -
                LEGEND_LABEL_VALUE_GAP -
                packing.valueColumnWidth
            geometry.push({
                x,
                width: packedItem.width,
                textY,
                swatch: {
                    x,
                    y: rowTop + (packing.rowHeight - LEGEND_SWATCH_HEIGHT) / 2,
                },
                label: {
                    x: labelX,
                    y: textY,
                    width: labelWidth,
                },
                value: {
                    x: labelX + labelWidth + LEGEND_LABEL_VALUE_GAP,
                    y: textY,
                    width: packing.valueColumnWidth,
                },
            })
        }
        return geometry
    }

    private measureText(text: string, fontSize: number) {
        return this.measurementPort.measure(text, fontSize, 'left')
    }
}
