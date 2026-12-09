import type { SizeData } from '@/core/types/sizeData'
import { themeManager } from '@/infrastructure/themes/themeManager'
import { Application, WebGLRenderer } from 'pixi.js'


export class PixiRenderer {
    private readonly _canvas: HTMLCanvasElement
    private maxRendererBufferSize: number = 0
    private maxTextureSize: number = 0
    private maxViewPortDims: [number, number] = [0, 0]
    private proportion = 0.5
    app: Application
    private initialized = false
    private destroyed = false

    private _appliedSize: SizeData | null = null
    private _appliedProportion: number | null = null

    constructor(canvas: HTMLCanvasElement) {
        this._canvas = canvas
        this.app = new Application()

    }

    getMaxSafeResolution(width: number, height: number): number {
        const absoluteMaxWidth = Math.min(this.maxTextureSize, this.maxRendererBufferSize, this.maxViewPortDims[0])
        const absoluteMaxHeight = Math.min(this.maxTextureSize, this.maxRendererBufferSize, this.maxViewPortDims[1])
        return Math.min(
            absoluteMaxWidth / width,
            absoluteMaxHeight / height
        )
    }

    async init() {
        if (this.destroyed) {
            throw new Error('PixiRenderer cannot be initialized after destroy')
        }
        if (this.initialized) {
            throw new Error('PixiRenderer is already initialized')
        }

        const sizeData = this.sizeData()
        const theme = themeManager.colors
        await this.app.init({
            width: sizeData.width,
            height: sizeData.height,
            canvas: this._canvas,
            backgroundColor: theme.panelBg,
            backgroundAlpha: 1,
            preference : 'webgl',
            resolution: window.devicePixelRatio,
            autoDensity: false,
        })
        const renderer = this.app.renderer as WebGLRenderer
        const gl = renderer.gl
        if (gl) {
            this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)
            this.maxRendererBufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
            this.maxViewPortDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS)
        }
        this.initialized = true
    }

    get isInitialized(): boolean {
        return this.initialized
    }

    setResolutionProportion(proportion: number): void {
        this.proportion = Math.min(1, Math.max(0, proportion))
    }

    applyPendingState(sizeData: SizeData): void {
        const { width, height } = sizeData
        if (width <= 0 || height <= 0) return

        const sizeChanged =
            this._appliedSize === null ||
            this._appliedSize.width !== width ||
            this._appliedSize.height !== height
        const proportionChanged =
            this._appliedProportion === null || this._appliedProportion !== this.proportion
        if (!sizeChanged && !proportionChanged) return

        const maxResolution = this.getMaxSafeResolution(width, height)
        if (!Number.isFinite(maxResolution) || maxResolution <= 0) return

        const resolution = maxResolution * this.proportion
        this.app.renderer.resize(width, height, resolution)
        this._appliedSize = { width, height }
        this._appliedProportion = this.proportion
    }

    sizeData(): SizeData {
        const rect = this._canvas.getBoundingClientRect()
        return {
            width: rect.width,
            height: rect.height,
        }
    }
    get resolution(): number {
        if (this.app.renderer === null) {
            return 1
        }
        return this.app.renderer.resolution
    }

    destroy(): void {
        if (this.destroyed) {
            return
        }
        if (!this.initialized) {
            throw new Error('PixiRenderer cannot be destroyed before initialization')
        }

        this.destroyed = true
        this.app.destroy()
    }
}
