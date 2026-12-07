import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import { RenderLayer } from '@/core/rendering/renderLayer'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { sharedTextMeasurement } from '@/infrastructure/rendering/labelLayer/utils/textMeasurement'
import { themeManager } from '@/infrastructure/themes/themeManager'
import {
    LEGEND_ITEM_FONT_SIZE,
    LEGEND_SWATCH_HEIGHT,
    LEGEND_SWATCH_WIDTH,
    LEGEND_TITLE_FONT_SIZE,
    LegendLayout,
    type LegendLayoutConfig,
    type LegendLayoutResult,
} from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayout'
import type { LegendItem } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/types/legendItem'
import { Text, TextStyle } from 'pixi.js'

export class LegendLayer extends RenderLayer<LegendLayout> {
    private titleText?: Text
    private labelTexts: Text[] = []
    private valueTexts: Text[] = []
    private titleStyle?: TextStyle
    private itemStyle?: TextStyle
    private appliedTitleFontSize?: number
    private appliedItemFontSize?: number
    private appliedTheme?: string

    constructor(title: string, measurementPort: FontSizeMeasurementPort = sharedTextMeasurement) {
        super(new LegendLayout(measurementPort))
        this.layoutDesign.setTitle(title)
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return []
    }

    /**
     * Measures the legend against the available width and returns the exact
     * extra height it needs. The caller feeds that height back into the chart
     * layout so the plot area shrinks by exactly this amount.
     */
    measure(config: LegendLayoutConfig): LegendLayoutResult {
        const result = this.layoutDesign.measure(config)
        this._needsRendering = true
        return result
    }

    updateItems(items: readonly LegendItem[]) {
        this.layoutDesign.setItems(items)
        this._needsRendering = true
    }

    updateValues(values: readonly string[]) {
        if (this.layoutDesign.updateValues(values)) {
            this._needsRendering = true
        }
    }

    protected _draw(): void {
        this.ensureTexts(this.layoutDesign.Items.length)
        this.ensureStyles()
        this.drawTitle()
        this.drawItems()
    }

    private ensureTexts(itemCount: number) {
        if (this.titleText === undefined && this.layoutDesign.Title.length > 0) {
            this.titleText = new Text({ text: this.layoutDesign.Title })
            this.container.addChild(this.titleText)
        }

        while (this.labelTexts.length > itemCount) {
            const text = this.labelTexts.pop()!
            this.container.removeChild(text)
            text.destroy()
        }
        while (this.valueTexts.length > itemCount) {
            const text = this.valueTexts.pop()!
            this.container.removeChild(text)
            text.destroy()
        }
        while (this.labelTexts.length < itemCount) {
            const text = new Text({ text: '' })
            this.labelTexts.push(text)
            this.container.addChild(text)
        }
        while (this.valueTexts.length < itemCount) {
            const text = new Text({ text: '' })
            this.valueTexts.push(text)
            this.container.addChild(text)
        }
    }

    private ensureStyles() {
        const titleFontSize = this.layoutDesign.TitleFontSize
        const itemFontSize = this.layoutDesign.ItemFontSize
        const currentTheme = themeManager.CurrentTheme

        if (
            this.titleStyle !== undefined &&
            this.itemStyle !== undefined &&
            this.appliedTitleFontSize === titleFontSize &&
            this.appliedItemFontSize === itemFontSize &&
            this.appliedTheme === currentTheme
        ) {
            return
        }

        const fill = themeManager.colors.textPrimary
        this.titleStyle = new TextStyle({
            fontSize: titleFontSize,
            fontWeight: 'bold',
            fill,
            align: 'left',
        })
        this.itemStyle = new TextStyle({
            fontSize: itemFontSize > 0 ? itemFontSize : LEGEND_ITEM_FONT_SIZE,
            fontWeight: 'bold',
            fill,
            align: 'left',
        })
        this.appliedTitleFontSize = titleFontSize
        this.appliedItemFontSize = itemFontSize
        this.appliedTheme = currentTheme
    }

    private drawTitle() {
        if (this.titleText === undefined) {
            return
        }
        const titleStyle =
            this.titleStyle ??
            new TextStyle({
                fontSize: LEGEND_TITLE_FONT_SIZE,
                fontWeight: 'bold',
                align: 'left',
            })
        const position = this.layoutDesign.TitlePosition
        if (this.titleText.text !== this.layoutDesign.Title) {
            this.titleText.text = this.layoutDesign.Title
        }
        if (this.titleText.style !== titleStyle) {
            this.titleText.style = titleStyle
        }
        this.titleText.x = position.x
        this.titleText.y = position.y
    }

    private drawItems() {
        const geometry = this.layoutDesign.ItemGeometry
        if (geometry.length !== this.layoutDesign.Items.length) {
            return
        }
        const itemStyle =
            this.itemStyle ??
            new TextStyle({
                fontSize: LEGEND_ITEM_FONT_SIZE,
                fontWeight: 'bold',
                align: 'left',
            })
        this.layoutDesign.Items.forEach((item, index) => {
            const itemGeometry = geometry[index]!
            const labelText = this.labelTexts[index]!
            const valueText = this.valueTexts[index]!

            if (labelText.text !== item.label) {
                labelText.text = item.label
            }
            if (labelText.style !== itemStyle) {
                labelText.style = itemStyle
            }
            labelText.x = itemGeometry.label.x
            labelText.y = itemGeometry.label.y

            if (valueText.text !== item.valueText) {
                valueText.text = item.valueText
            }
            if (valueText.style !== itemStyle) {
                valueText.style = itemStyle
            }
            valueText.x = itemGeometry.value.x
            valueText.y = itemGeometry.value.y

            this.graphics
                .rect(
                    itemGeometry.swatch.x,
                    itemGeometry.swatch.y,
                    LEGEND_SWATCH_WIDTH,
                    LEGEND_SWATCH_HEIGHT,
                )
                .fill({ color: item.color, alpha: 1 })
        })
    }

    protected _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
    }

    protected _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
    }

    protected _destroy(): void {
        if (this.titleText !== undefined) {
            this.container.removeChild(this.titleText)
            this.titleText.destroy()
            this.titleText = undefined
        }
        for (const text of this.labelTexts) {
            this.container.removeChild(text)
            text.destroy()
        }
        for (const text of this.valueTexts) {
            this.container.removeChild(text)
            text.destroy()
        }
        this.labelTexts = []
        this.valueTexts = []
    }
}
