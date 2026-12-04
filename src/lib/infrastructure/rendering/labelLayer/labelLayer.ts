import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { SharedFontSizeResolver } from "@/infrastructure/rendering/labelLayer/fontFitting/sharedFontSizeResolver"
import type { FontSizeSlot } from "@/infrastructure/rendering/labelLayer/fontFitting/types"
import { LabelLayout } from "@/infrastructure/rendering/labelLayer/labelLayout"
import type { LabelDescription, TextAlignments } from "@/infrastructure/rendering/labelLayer/types/types"
import { MeasureText } from "@/infrastructure/rendering/labelLayer/utils/textMeasurement"
import {Text} from 'pixi.js'

export const LabelSizingModes = {
    AutoFit: 'autoFit',
    Shared: 'shared',
} as const
export type LabelSizingMode = (typeof LabelSizingModes)[keyof typeof LabelSizingModes]

export class LabelLayer extends RenderLayer<LabelLayout> {
    private readonly labelDescription: LabelDescription
    private readonly sizingMode: LabelSizingMode
    private textGraphics?: Text
    private readonly measureText = new MeasureText()
    private readonly fontSizeResolver = new SharedFontSizeResolver(this.measureText)
    private _customFontSize?: number
    private _fittedFontSize?: number

    constructor(labelDescription: LabelDescription, sizingMode: LabelSizingMode) {
        super(new LabelLayout())
        this.labelDescription = labelDescription
        this.sizingMode = sizingMode
    }

    get Text(): string {
        return this.labelDescription.text
    }

    buildFontSizeSlot(): FontSizeSlot {
        return {
            text: this.labelDescription.text,
            alignment: this.labelDescription.textAlignment,
            box: { width: this.layoutDesign.width, height: this.layoutDesign.height },
            minFontSize: this.layoutDesign.minFontSize,
            maxFontSize: this.layoutDesign.maxFontSize,
        }
    }

    private setFittedFontSize() {
        if (this.sizingMode === LabelSizingModes.Shared) {
            return
        }
        const result = this.fontSizeResolver.resolve([this.buildFontSizeSlot()])
        this._fittedFontSize = result.fontSize
    }

    protected _draw(): void {
        this.removeCurrentText()

        if (this.labelDescription.text.length === 0) {
            return
        }
        const { text: labelText, textAlignment } = this.labelDescription
        const fontSize = this._customFontSize ?? this._fittedFontSize
        if (fontSize === undefined) {
            return
        }
        const text = this.buildText(labelText, fontSize, textAlignment)
        text.x = this.resolveTextX(text.width, textAlignment)
        text.y = this.layoutDesign.centeredY(text.height)

        this.container.addChild(text)
        this.textGraphics = text
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return []
    }

    set CustomFontSize(fontSize: number | undefined) {
        if (this._customFontSize === fontSize) {
            return
        }
        this._customFontSize = fontSize
        this._needsRendering = true
    }

    protected _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
    }

    protected _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.setFittedFontSize()
    }

    public updateText(text: string) {
        if (text === this.labelDescription.text) {
            return
        }
        this.labelDescription.text = text
        this.setFittedFontSize()
        this._needsRendering = true
    }

    private removeCurrentText(): void {
        if (this.textGraphics === undefined) {
            return
        }
        this.container.removeChild(this.textGraphics)
        this.textGraphics.destroy()
        this.textGraphics = undefined
    }

    private buildText(textValue: string, fontSize: number, textAlignment: TextAlignments): Text {
        return new Text({
            text: textValue,
            style: this.measureText.resolveTextStyle(fontSize, textAlignment),
        })
    }

    private resolveTextX(textWidth: number, textAlignment: TextAlignments): number {
        if (textAlignment === 'left') {
            return 0
        }

        if (textAlignment === 'right') {
            return this.layoutDesign.width - textWidth
        }

        return this.layoutDesign.centeredX(textWidth)
    }

    protected _destroy(): void {
        this.removeCurrentText()
        this.textGraphics?.destroy()
    }
}
