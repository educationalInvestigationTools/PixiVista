
import { GetPerformanceMetrics } from '@/application/querys/getPerformanceMetrics'
import {
    DestroyCommandEventLabel,
    type DestroyCommand,
} from '@/application/commands/destroyCommand'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { RenderLayer } from '@/core/rendering/renderLayer'
import { PixiRenderer } from '@/core/rendering/pixiRenderer'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import type { SizeData } from '@/core/types/sizeData'
import { UPDATE_PRIORITY } from 'pixi.js'
import type { EventMediator } from '@/utils/eventMediator'
import { ChangeCanvasResolutionCommandLabel, type ChangeCanvasResolutionCommand } from '@/application/commands/changeCanvasResolutionCommand'
import { themes } from '@/infrastructure/themes/theme'
import { ChangeThemeCommand, ChangeThemeCommandLabel } from '@/application/commands/changeThemeCommand'

export class RenderManager {
    private pixiRenderer: PixiRenderer
    private eventMediator: EventMediator

    constructor(htmlElement: HTMLElement, eventMediator: EventMediator) {
        const canvas = document.createElement('canvas')
        canvas.style.height = '100%'
        canvas.style.width = '100%'
        htmlElement.appendChild(canvas)
        this.pixiRenderer = new PixiRenderer(canvas)
        this.eventMediator = eventMediator
        this.eventMediator.addHandler<DestroyCommand>(DestroyCommandEventLabel, async () =>
            this.pixiRenderer.destroy(),
        )
        this.eventMediator.addHandler<ChangeCanvasResolutionCommand>(
            ChangeCanvasResolutionCommandLabel,
            async (command) => {
                // O(1): the tick applies the pending resolution before drawing.
                this.pixiRenderer.setResolutionProportion(command.proportion)
            },
        )


    }
    async init(componentRenderLayer: RenderLayer<LayoutDesign>) {
        await this.pixiRenderer.init()
        this.eventMediator.addHandler<ChangeThemeCommand>(ChangeThemeCommandLabel, async (command) => {
            const theme = command.theme
            const hexColor = parseInt(themes[theme].panelBg.replace('#', ''), 16)
            this.pixiRenderer.app.renderer.background.color = hexColor
            componentRenderLayer.markAsDirty()
        })
        const componentLayer = componentRenderLayer
        this.pixiRenderer.app.stage.addChild(componentLayer.container)

        let frameStart = 0
        let frameSizeData: SizeData | null = null

        // Pre-render at NORMAL priority, before Pixi's LOW-priority render.
        // A pending resize is therefore drawn immediately and never leaves a
        // cleared canvas for a frame.
        this.pixiRenderer.app.ticker.add(() => {
            frameStart = performance.now()
            frameSizeData = this.sizeData
            this.pixiRenderer.applyPendingState(frameSizeData)
            componentLayer.requestSize(frameSizeData)
            componentLayer.Draw()
        })

        // Post-render at UTILITY priority, after Pixi's LOW-priority render.
        // Measures the whole rendering step: size read, pending state apply,
        // layer draw, and Pixi's render pass.
        this.pixiRenderer.app.ticker.add(
            () => {
                if (frameSizeData === null) return

                const performanceMetrics: PerformanceMetrics = {
                    renderTimeMs: performance.now() - frameStart,
                    sizeData: {
                        width: frameSizeData.width,
                        height: frameSizeData.height,
                    },
                    resolution: this.pixiRenderer.resolution,
                    refreshRateFps: this.pixiRenderer.app.ticker.FPS,
                    observedAt: new Date(),
                }
                this.eventMediator.publish(new GetPerformanceMetrics(performanceMetrics))
            },
            undefined,
            UPDATE_PRIORITY.UTILITY,
        )
    }

    get sizeData() {
        return this.pixiRenderer.sizeData()
    }

    get expectedWidth() {
        const devicePixelRatio = this.pixiRenderer.resolution
        return Math.floor(this.sizeData.width * devicePixelRatio)
    }
}
