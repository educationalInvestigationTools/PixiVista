import { Container, Graphics } from 'pixi.js'

import type { SizeData } from '@/core/types/sizeData'
import type { Point2D } from '@/core/types/point2D'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'

export abstract class RenderLayer<LayoutData extends LayoutDesign> {
    protected graphics: Graphics = new Graphics()
    container: Container = new Container()
    layoutDesign: LayoutData
    protected _needsRendering: boolean = true
    private _pendingSize: SizeData | null = null

    protected constructor(layoutData: LayoutData) {
        this.layoutDesign = layoutData
        this.container.addChild(this.graphics)
    }

    protected abstract _draw(): void

    Draw(): void {
        if (this._pendingSize) {
            const sizeData = this._pendingSize
            this._pendingSize = null
            this.updateSize(sizeData)
        }

        this.container.position.set(this.layoutDesign.x, this.layoutDesign.y)
        if (this._needsRendering) {
            this.graphics.clear()
            this._draw()
            this._needsRendering = false
        }
        for (const child of this.Children) {
            child.Draw()
        }
    }

    abstract get Children(): RenderLayer<LayoutDesign>[]

    updatePosition(positionData: Point2D) {
        this._updatePosition(positionData)
        this._needsRendering = true
    }
    protected abstract _updatePosition(positionData: Point2D): void

    protected get hasPendingSize(): boolean {
        return this._pendingSize !== null
    }

    requestSize(sizeData: SizeData) {
        if (
            this.layoutDesign.width === sizeData.width &&
            this.layoutDesign.height === sizeData.height
        ) {
            this._pendingSize = null
            return
        }

        this._pendingSize = { width: sizeData.width, height: sizeData.height }
    }

    updateSize(sizeData: SizeData) {
        this._updateSize(sizeData)
        this._needsRendering = true
    }
    protected abstract _updateSize(sizeData: SizeData): void

    markAsDirty() {
        this._needsRendering = true
        for (const child of this.Children) {
            child.markAsDirty()
        }
    }

    destroy() {
        this._destroy()
        for (const child of this.Children) {
            child.destroy()
        }
        this.graphics.destroy()
        this.container.destroy()
    }
    protected abstract _destroy(): void
}
