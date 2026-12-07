import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { SharedFontSizeResolver } from "@/infrastructure/rendering/labelLayer/fontFitting/sharedFontSizeResolver"
import type { FontSizeMeasurementPort } from "@/infrastructure/rendering/labelLayer/fontFitting/types"
import { LabelLayer, LabelSizingModes } from "@/infrastructure/rendering/labelLayer/labelLayer"
import { sharedTextMeasurement } from "@/infrastructure/rendering/labelLayer/utils/textMeasurement"
import { LineLabelsLayout } from "@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayout"
import type { LineLayerDescription } from "@/infrastructure/rendering/lineLabelsLayer/types/lineLayerDescription"


export class LineLabelsLayer extends RenderLayer<LineLabelsLayout> {
    readonly labels: LabelLayer[] = []
    private readonly fontSizeResolver: SharedFontSizeResolver
    private fontMetricsDirty = false

    constructor(
        description: LineLayerDescription,
        measurementPort: FontSizeMeasurementPort = sharedTextMeasurement,
    ) {
        super(new LineLabelsLayout(description))
        this.fontSizeResolver = new SharedFontSizeResolver(measurementPort)
        this.ensureLabelCount()
    }

    protected _draw(): void {
        // One measurement pass per render, no matter how many size/text
        // updates happened before the draw.
        if (!this.fontMetricsDirty) {
            return
        }
        this.fontMetricsDirty = false
        this.applySharedFontSize()
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return this.labels
    }

    /**
     * Applies a new description in place. Labels are reused and only added or
     * destroyed when the division count changes. Returns whether the label
     * count changed, so callers know they must refresh the label texts.
     */
    updateDescription(description: LineLayerDescription): boolean {
        const countChanged = description.positionsNormalized.length !== this.labels.length
        this.layoutDesign.description = description
        if (!countChanged) {
            return false
        }
        this.ensureLabelCount()
        this.fontMetricsDirty = true
        this._needsRendering = true
        return true
    }

    private ensureLabelCount() {
        const description = this.layoutDesign.description
        const count = description.positionsNormalized.length
        while (this.labels.length > count) {
            const label = this.labels.pop()!
            this.container.removeChild(label.container)
            label.destroy()
        }
        while (this.labels.length < count) {
            const index = this.labels.length
            const labelLayer = new LabelLayer(
                {
                    text: '',
                    textAlignment: description.alignmentCallback(index, count),
                },
                LabelSizingModes.Shared,
            )
            this.labels.push(labelLayer)
            this.container.addChild(labelLayer.container)
        }
        this.labels.forEach((label, index) => {
            label.setTextAlignment(description.alignmentCallback(index, count))
        })
    }

    updateLabelsText(texts: string[]) {
        if (texts.length !== this.labels.length) {
            throw new Error(
                `Expected ${this.labels.length} label texts, received ${texts.length}`,
            )
        }
        const textsChanged = texts.some((text, index) => text !== this.labels[index]!.Text)
        if (!textsChanged) {
            return
        }
        texts.forEach((text, index) => this.labels[index]!.updateText(text))
        this.fontMetricsDirty = true
        this._needsRendering = true
    }

    private applySharedFontSize() {
        const result = this.fontSizeResolver.resolve(
            this.labels.map((label) => label.buildFontSizeSlot()),
        )
        this.labels.forEach((label, index) => {
            label.CustomFontSize = result.renderable[index] ? result.fontSize : undefined
        })
    }

    protected _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this.labels.forEach((label, index) => {
            label.updatePosition(this.layoutDesign.buildLabelPosition(index))
        })
    }

    protected _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.labels.forEach((label, index) => {
            label.updateSize(this.layoutDesign.buildLabelSize(index))
            label.updatePosition(this.layoutDesign.buildLabelPosition(index))
        })
        this.fontMetricsDirty = true
    }

    protected _destroy(): void {

    }
}
