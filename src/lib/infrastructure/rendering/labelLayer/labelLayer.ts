import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { SharedFontSizeResolver } from "@/infrastructure/rendering/labelLayer/fontFitting/sharedFontSizeResolver"
import type { FontSizeSlot } from "@/infrastructure/rendering/labelLayer/fontFitting/types"
import { LabelLayout } from "@/infrastructure/rendering/labelLayer/labelLayout"
import type { LabelDescription, TextAlignments } from "@/infrastructure/rendering/labelLayer/types/types"
import { sharedTextMeasurement, sharedTextStyles } from "@/infrastructure/rendering/labelLayer/utils/textMeasurement"
import { themeManager } from "@/infrastructure/themes/themeManager"
import { Text } from 'pixi.js'

export const LabelSizingModes = {
    AutoFit: 'autoFit',
    Shared: 'shared',
} as const
export type LabelSizingMode = (typeof LabelSizingModes)[keyof typeof LabelSizingModes]

export class LabelLayer extends RenderLayer<LabelLayout> {
    private readonly labelDescription: LabelDescription
    private readonly sizingMode: LabelSizingMode
    private textGraphics?: Text
    private fontSizeResolver?: SharedFontSizeResolver
    private _customFontSize?: number
    private _fittedFontSize?: number
    private appliedText?: string
    private appliedFontSize?: number
    private appliedAlignment?: TextAlignments
    private appliedTheme?: string

    constructor(labelDescription: LabelDescription, sizingMode: LabelSizingMode) {
        super(new LabelLayout())
        this.labelDescription = labelDescription
        this.sizingMode = sizingMode
    }

    get Text(): string {
        return this.labelDescription.text
    }

    get TextAlignment(): TextAlignments {
        return this.labelDescription.textAlignment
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
        if (this.fontSizeResolver === undefined) {
            this.fontSizeResolver = new SharedFontSizeResolver(sharedTextMeasurement)
        }
        const result = this.fontSizeResolver.resolve([this.buildFontSizeSlot()])
        this._fittedFontSize = result.fontSize
        this._needsRendering = true
    }

    protected _draw(): void {
        const { text, textAlignment } = this.labelDescription
        const fontSize = this._customFontSize ?? this._fittedFontSize
        if (text.length === 0 || fontSize === undefined) {
            this.removeCurrentText()
            return
        }

        const currentTheme = themeManager.CurrentTheme
        if (this.textGraphics === undefined) {
            const textGraphics = new Text({
                text,
                style: sharedTextStyles.resolveTextStyle(fontSize, textAlignment),
            })
            this.container.addChild(textGraphics)
            this.textGraphics = textGraphics
            this.appliedText = text
            this.appliedFontSize = fontSize
            this.appliedAlignment = textAlignment
        } else {
            if (this.appliedText !== text) {
                this.textGraphics.text = text
                this.appliedText = text
            }
            if (
                this.appliedTheme !== currentTheme ||
                this.appliedFontSize !== fontSize ||
                this.appliedAlignment !== textAlignment
            ) {
                this.textGraphics.style = sharedTextStyles.resolveTextStyle(
                    fontSize,
                    textAlignment,
                )
                this.appliedFontSize = fontSize
                this.appliedAlignment = textAlignment
            }
        }
        this.appliedTheme = currentTheme

        this.textGraphics.x = this.resolveTextX(this.textGraphics.width, textAlignment)
        this.textGraphics.y = this.layoutDesign.centeredY(this.textGraphics.height)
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

    setTextAlignment(textAlignment: TextAlignments) {
        if (textAlignment === this.labelDescription.textAlignment) {
            return
        }
        this.labelDescription.textAlignment = textAlignment
        this.setFittedFontSize()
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
        this.appliedText = undefined
        this.appliedFontSize = undefined
        this.appliedAlignment = undefined
        this.appliedTheme = undefined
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
    }
}
