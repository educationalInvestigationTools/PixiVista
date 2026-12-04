import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import type { GridDescription } from "@/debugComponents/labelsLayer/domain/types/gridDescription"
import { LabelsGridLayout } from "@/debugComponents/labelsLayer/infrastructure/rendering/labelsGridLayout"
import { generateRandomString } from "@/debugComponents/labelsLayer/utils/utils"
import { LabelLayer, LabelSizingModes } from "@/infrastructure/rendering/labelLayer/labelLayer"

export class LabelsGridLayer extends RenderLayer<LabelsGridLayout> {
    labels: LabelLayer[][] = []

    constructor(gridDescription: GridDescription) {
        super(new LabelsGridLayout(gridDescription))
        for (let i = 0; i < gridDescription.columnsPerRow.length; i++) {
            this.labels.push([])
            for (let j = 0; j < gridDescription.columnsPerRow[i]!; j++) {
                const labelLayer = new LabelLayer(
                    {
                        text: generateRandomString(1, 100),
                        textAlignment: 'left',
                    },
                    LabelSizingModes.AutoFit,
                )
                this.container.addChild(labelLayer.container)
                this.labels[i]!.push(labelLayer)
            }
        }
    }

    protected _draw(): void {
        for (let i = 0; i < this.labels.length; i++) {
            for (let j = 0; j < this.labels[i]!.length; j++) {
                const labelLayer = this.labels[i]![j]!
                const x = labelLayer.layoutDesign.x
                const y = labelLayer.layoutDesign.y
                const width = labelLayer.layoutDesign.width
                const height = labelLayer.layoutDesign.height
                this.graphics.rect(x, y, width, height).stroke({
                    width: 2,
                    color: 'red',
                })
            }
        }
    }

    get GridDescription() {
        return this.layoutDesign.gridDescription
    }

    getRowAndColumn(positionData: Point2D): [number, number] {
        const rows = this.layoutDesign.gridDescription.columnsPerRow.length
        const rowHeight = this.layoutDesign.height / rows
        const row = Math.max(0, Math.min(rows - 1, Math.floor(positionData.y / rowHeight)))
        const columns = this.layoutDesign.gridDescription.columnsPerRow[row]!
        const columnWidth = this.layoutDesign.width / columns
        const column = Math.max(0, Math.min(columns - 1, Math.floor(positionData.x / columnWidth)))
        return [row, column]
    }

    updateLabelText(text: string, row: number, column: number) {
        this.labels[row]?.[column]?.updateText(text)
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        return this.labels.flat()
    }

    protected _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        for (let i = 0; i < this.labels.length; i++) {
            for (let j = 0; j < this.labels[i]!.length; j++) {
                const labelLayer = this.labels[i]![j]!
                labelLayer.updatePosition(this.layoutDesign.buildLabelPosition(i, j))
                labelLayer.updateSize(this.layoutDesign.buildLabelSize(i))
            }
        }
    }
    protected _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        for (let i = 0; i < this.labels.length; i++) {
            for (let j = 0; j < this.labels[i]!.length; j++) {
                const labelLayer = this.labels[i]![j]!
                labelLayer.updateSize(this.layoutDesign.buildLabelSize(i))
                labelLayer.updatePosition(this.layoutDesign.buildLabelPosition(i, j))
            }
        }
    }

    protected _destroy(): void {

    }
}
