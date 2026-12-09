// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { PixiRenderer } from '@/core/rendering/pixiRenderer'

const MAX_SAFE_SIZE = 4096

type RendererTestSeam = {
    app: {
        renderer: {
            resize: (width: number, height: number, resolution: number) => void
        }
    }
    maxTextureSize: number
    maxRendererBufferSize: number
    maxViewPortDims: [number, number]
}

function createRenderer() {
    const renderer = new PixiRenderer(document.createElement('canvas'))
    const resize = vi.fn()
    const seam = renderer as unknown as RendererTestSeam

    seam.app = { renderer: { resize } }
    seam.maxTextureSize = MAX_SAFE_SIZE
    seam.maxRendererBufferSize = MAX_SAFE_SIZE
    seam.maxViewPortDims = [MAX_SAFE_SIZE, MAX_SAFE_SIZE]

    return { renderer, resize }
}

describe('PixiRenderer resolution scheduling', () => {
    it('does not resize when the resolution setting changes', () => {
        const { renderer, resize } = createRenderer()

        renderer.setResolutionProportion(0.5)

        expect(resize).not.toHaveBeenCalled()
    })

    it('applies the pending resolution once on the next tick', () => {
        const { renderer, resize } = createRenderer()

        renderer.setResolutionProportion(0.5)
        renderer.applyPendingState({ width: 100, height: 100 })

        expect(resize).toHaveBeenCalledTimes(1)
        expect(resize).toHaveBeenCalledWith(100, 100, expect.closeTo(20.48))
    })

    it('coalesces several setting changes into one resize with the last value', () => {
        const { renderer, resize } = createRenderer()

        renderer.setResolutionProportion(0.25)
        renderer.setResolutionProportion(0.75)
        renderer.applyPendingState({ width: 100, height: 100 })

        expect(resize).toHaveBeenCalledTimes(1)
        expect(resize).toHaveBeenCalledWith(100, 100, expect.closeTo(30.72))
    })

    it('does not resize again while size and proportion are unchanged', () => {
        const { renderer, resize } = createRenderer()
        const size = { width: 100, height: 100 }

        renderer.setResolutionProportion(0.5)
        renderer.applyPendingState(size)
        renderer.applyPendingState(size)

        expect(resize).toHaveBeenCalledTimes(1)
    })

    it('applies a size change even when the proportion is unchanged', () => {
        const { renderer, resize } = createRenderer()

        renderer.setResolutionProportion(0.5)
        renderer.applyPendingState({ width: 100, height: 100 })
        renderer.applyPendingState({ width: 200, height: 100 })

        expect(resize).toHaveBeenCalledTimes(2)
        expect(resize).toHaveBeenLastCalledWith(200, 100, expect.closeTo(10.24))
    })
})

describe('PixiRenderer lifecycle', () => {
    it('rejects destroy before initialization', () => {
        const { renderer } = createRenderer()

        expect(() => renderer.destroy()).toThrow('before initialization')
        expect(renderer.isInitialized).toBe(false)
    })
})
