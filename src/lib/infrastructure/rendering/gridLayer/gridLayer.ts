import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import { themeManager } from "@/infrastructure/themes/themeManager"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { GridLayout } from "@/infrastructure/rendering/gridLayer/gridLayout"
import { getOrientationGivenSide, oppositeOrientation, type Side } from "@/infrastructure/rendering/gridLayer/types"
import type { TextAlignments } from "@/infrastructure/rendering/labelLayer/types/types"
import { LineLabelsLayer } from "@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayer"
import type { LineLayerDescription } from "@/infrastructure/rendering/lineLabelsLayer/types/lineLayerDescription"

type CachedLabelDescription = {
    divisions: number
    description: LineLayerDescription
}

export class GridLayer extends RenderLayer<GridLayout> {
    private lineLabels: Map<Side, LineLabelsLayer> = new Map()
    private labelDescriptions: Map<Side, CachedLabelDescription> = new Map()

    constructor() {
        super(new GridLayout({ sides: new Map() }))
    }

    /**
     * Builds the description for a side, reusing the previous one when the
     * division count did not change. This keeps steady-state resizes free of
     * per-side description/array allocation.
     */
    private buildDescription(side: Side): LineLayerDescription {
        const orientation = getOrientationGivenSide(side)
        const divisions = Math.max(
            1,
            orientation === 'vertical'
                ? this.layoutDesign.verticalDivisions
                : this.layoutDesign.horizontalDivisions,
        )
        const cached = this.labelDescriptions.get(side)
        if (cached !== undefined && cached.divisions === divisions) {
            return cached.description
        }
        const positionsNormalized: number[] = []
        for (let i = 0; i <= divisions; i++) {
            positionsNormalized.push(i / divisions)
        }
        const description: LineLayerDescription = {
            positionsNormalized,
            orientation: oppositeOrientation(orientation),
            alignmentCallback: this.buildAlignmentCallback(side),
        }
        this.labelDescriptions.set(side, { divisions, description })
        return description
    }

    /**
     * Reconciles the label layers with the configured sides, reusing existing
     * layers. Returns the sides whose label count changed and therefore need
     * their texts refreshed.
     */
    private reconcileLabelSides(): Side[] {
        const changedSides: Side[] = []
        for (const [side, child] of this.lineLabels) {
            if (!this.layoutDesign.gridLayoutDescription.sides.has(side)) {
                this.container.removeChild(child.container)
                this.lineLabels.delete(side)
                this.labelDescriptions.delete(side)
                child.destroy()
            }
        }
        for (const side of this.layoutDesign.gridLayoutDescription.sides.keys()) {
            let child = this.lineLabels.get(side)
            if (child === undefined) {
                child = new LineLabelsLayer(this.buildDescription(side))
                this.lineLabels.set(side, child)
                this.container.addChild(child.container)
                changedSides.push(side)
                continue
            }
            if (child.updateDescription(this.buildDescription(side))) {
                changedSides.push(side)
            }
        }
        return changedSides
    }

    addLabelSide(side: Side, labelGenerator: (arg0: number) => string) {
        this.layoutDesign.gridLayoutDescription.sides.set(side, labelGenerator)
    }

    removeLabelSide(side: Side) {
        this.layoutDesign.gridLayoutDescription.sides.delete(side)
    }

    private buildAlignmentCallback(side: Side): (_arg0: number, _length: number) => TextAlignments {
        if (side === 'left') {
            return (_arg0: number, _length: number) => 'right'
        } else if (side === 'right') {
            return (_arg0: number, _length: number) => 'right'
        } else {
            return (arg0: number, length: number) => {
                if (arg0 === 0) {
                    return 'left'
                } else if (arg0 === length - 1) {
                    return 'right'
                } else {
                    return 'center'
                }
            }
        }
    }

    get GridSizeData(): SizeData {
        return this.layoutDesign.buildGridSize()
    }

    get GridPosData(): Point2D {
        return this.layoutDesign.buildGridPosition()
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        const children = []
        for (const child of this.lineLabels.values()) children.push(child)
        return children
    }

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this.syncLabelPositions()
    }

    private syncLabelPositions() {
        for (const [side, child] of this.lineLabels) {
            child.updatePosition(this.layoutDesign.buildLabelsPosition(side))
        }
    }

    private syncLabelGeometry() {
        for (const [side, child] of this.lineLabels) {
            child.updatePosition(this.layoutDesign.buildLabelsPosition(side))
            child.updateSize(this.layoutDesign.buildLabelsSize(side))
        }
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.layoutDesign.updateDivisions()
        const changedSides = this.reconcileLabelSides()
        for (const side of changedSides) {
            this.updateLabels(side)
        }
        this.syncLabelGeometry()
    }

    protected _draw() {
        const gridPosition = this.layoutDesign.buildGridPosition()
        const gridSize = this.layoutDesign.buildGridSize()

        const x0 = gridPosition.x
        const y0 = gridPosition.y
        const width = gridSize.width
        const height = gridSize.height
        const xDivisions = this.layoutDesign.verticalDivisions
        const yDivisions = this.layoutDesign.horizontalDivisions
        this.graphics.rect(x0, y0, width, height).stroke({ width: 1, color: 'white', alpha: 0.2 })

        const currentTheme = themeManager.colors
        for (let i = 0; i <= xDivisions; i++) {
            const ratio = xDivisions <= 0 ? 0.5 : i / xDivisions
            const xDivision = x0 + ratio * width
            this.graphics
                .moveTo(xDivision, y0 + height)
                .lineTo(xDivision, y0)
                .stroke({
                    color: currentTheme.textPrimary,
                    width: 1,
                    alpha: 0.15,
                })
        }

        for (let i = 0; i <= yDivisions; i++) {
            const ratio = yDivisions <= 0 ? 0.5 : i / yDivisions
            const yDivision = y0 + ratio * height
            this.graphics
                .moveTo(x0, yDivision)
                .lineTo(x0 + width, yDivision)
                .stroke({ color: currentTheme.textPrimary, width: 1, alpha: 0.15 })
        }
    }

    updateLabels(side: Side) {
        const layer = this.lineLabels.get(side)
        if (layer === undefined) {
            return
        }
        const generator = this.layoutDesign.gridLayoutDescription.sides.get(side)
        if (generator === undefined) {
            return
        }
        const positions = layer.layoutDesign.description.positionsNormalized
        layer.updateLabelsText(positions.map((position) => generator(position)))
    }

    protected _destroy(): void {

    }
}
