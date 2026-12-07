// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { RenderLayer } from '@/core/rendering/renderLayer'
import { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'

class TestLayer extends RenderLayer<LayoutDesign> {
    sizeUpdateCount = 0

    constructor() {
        super(new LayoutDesign())
    }

    protected _draw(): void {}

    get Children(): RenderLayer<LayoutDesign>[] {
        return []
    }

    protected _updatePosition(_positionData: Point2D): void {}

    protected _updateSize(sizeData: SizeData): void {
        this.sizeUpdateCount += 1
        this.layoutDesign.updateSizeData(sizeData)
    }

    protected _destroy(): void {}
}

describe('RenderLayer size requests', () => {
    it('defers the layout update until Draw', () => {
        const layer = new TestLayer()

        layer.requestSize({ width: 100, height: 50 })

        expect(layer.sizeUpdateCount).toBe(0)

        layer.Draw()

        expect(layer.sizeUpdateCount).toBe(1)
        expect(layer.layoutDesign.width).toBe(100)
        expect(layer.layoutDesign.height).toBe(50)
    })

    it('applies a size request only once', () => {
        const layer = new TestLayer()

        layer.requestSize({ width: 100, height: 50 })
        layer.Draw()
        layer.Draw()

        expect(layer.sizeUpdateCount).toBe(1)
    })

    it('coalesces several requests into the last one', () => {
        const layer = new TestLayer()

        layer.requestSize({ width: 100, height: 50 })
        layer.requestSize({ width: 200, height: 80 })
        layer.Draw()

        expect(layer.sizeUpdateCount).toBe(1)
        expect(layer.layoutDesign.width).toBe(200)
        expect(layer.layoutDesign.height).toBe(80)
    })

    it('drops a pending size that matches the current layout', () => {
        const layer = new TestLayer()

        layer.requestSize({ width: 100, height: 50 })
        layer.Draw()
        layer.requestSize({ width: 200, height: 80 })
        layer.requestSize({ width: 100, height: 50 })
        layer.Draw()

        expect(layer.sizeUpdateCount).toBe(1)
        expect(layer.layoutDesign.width).toBe(100)
        expect(layer.layoutDesign.height).toBe(50)
    })

    it('keeps updateSize immediate for internal cascades', () => {
        const layer = new TestLayer()

        layer.updateSize({ width: 30, height: 20 })

        expect(layer.sizeUpdateCount).toBe(1)
        expect(layer.layoutDesign.width).toBe(30)
        expect(layer.layoutDesign.height).toBe(20)
    })
})
