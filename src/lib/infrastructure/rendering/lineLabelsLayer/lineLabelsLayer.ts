import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { SharedFontSizeResolver } from "@/infrastructure/rendering/labelLayer/fontFitting/sharedFontSizeResolver"
import { LabelLayer, LabelSizingModes } from "@/infrastructure/rendering/labelLayer/labelLayer"
import { MeasureText } from "@/infrastructure/rendering/labelLayer/utils/textMeasurement"
import { LineLabelsLayout } from "@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayout"
import type { LineLayerDescription } from "@/infrastructure/rendering/lineLabelsLayer/types/lineLayerDescription"


export class LineLabelsLayer extends RenderLayer<LineLabelsLayout> {
    labels: LabelLayer[] = []
    private readonly fontSizeResolver = new SharedFontSizeResolver(new MeasureText())
    private groupWidth?: number
    private groupHeight?: number

    constructor(description: LineLayerDescription) {
        super(new LineLabelsLayout(description))
        const n = this.layoutDesign.description.positionsNormalized.length
        this.layoutDesign.description.positionsNormalized.map((x, i) => {
            const labelLayer = new LabelLayer(
                {
                    text: '',
                    textAlignment: this.layoutDesign.description.alignmentCallback(i, n),
                },
                LabelSizingModes.Shared,
            )
            this.labels.push(labelLayer)
            this.container.addChild(labelLayer.container)
        })
    }

    protected _draw(): void {}
    get Children(): RenderLayer<LayoutDesign>[] {
        return this.labels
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
        this.applySharedFontSize()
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
        this.labels.map((x, i) => x.updatePosition(this.layoutDesign.buildLabelPosition(i)))
    }
    protected _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.labels.map((x, i) => {
            x.updateSize(this.layoutDesign.buildLabelSize(i))
            x.updatePosition(this.layoutDesign.buildLabelPosition(i))
        })
        const width = this.layoutDesign.width
        const height = this.layoutDesign.height
        if (width === this.groupWidth && height === this.groupHeight) {
            return
        }
        this.groupWidth = width
        this.groupHeight = height
        this.applySharedFontSize()
    }

    protected _destroy(): void {

    }
}
