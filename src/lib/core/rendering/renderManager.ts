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
import {
    ChangeCanvasResolutionCommandLabel,
    type ChangeCanvasResolutionCommand,
} from '@/application/commands/changeCanvasResolutionCommand'
import { themes } from '@/infrastructure/themes/theme'
import {
    ChangeThemeCommand,
    ChangeThemeCommandLabel,
} from '@/application/commands/changeThemeCommand'
import {
    elapsedMsSince,
    frameTimeToRefreshRateFps,
    nextAverageRefreshRateFps,
} from '@/core/rendering/metricsTiming'
import { normalizeMaxFps, type RenderManagerOptions } from '@/core/rendering/renderManagerOptions'

export type { RenderManagerOptions } from '@/core/rendering/renderManagerOptions'

export class RenderManager {
    private pixiRenderer: PixiRenderer
    private eventMediator: EventMediator
    private readonly maxFps: number | undefined
    private readonly publishMetrics: boolean
    private destroyed = false
    private pixiInitialized = false
    // Timestamp recorded by the resolution command handler. It is consumed by
    // the next pre-render tick to measure input-to-submit latency.
    private pendingInputTimestampMs: number | null = null

    constructor(
        htmlElement: HTMLElement,
        eventMediator: EventMediator,
        options: RenderManagerOptions = {},
    ) {
        this.maxFps = normalizeMaxFps(options.maxFps)
        this.publishMetrics = options.publishMetrics ?? true
        const canvas = document.createElement('canvas')
        canvas.style.height = '100%'
        canvas.style.width = '100%'
        htmlElement.appendChild(canvas)
        this.pixiRenderer = new PixiRenderer(canvas)
        this.eventMediator = eventMediator
        this.eventMediator.addHandler<DestroyCommand>(DestroyCommandEventLabel, async () =>
            this.destroy(),
        )
        this.eventMediator.addHandler<ChangeCanvasResolutionCommand>(
            ChangeCanvasResolutionCommandLabel,
            async (command) => {
                // Only resolution changes are instrumented: theme changes are
                // not measured in this version. Commands that arrive before
                // the next tick coalesce to the latest timestamp, matching the
                // coalesced pending resolution.
                this.pendingInputTimestampMs = performance.now()
                // O(1): the tick applies the pending resolution before drawing.
                this.pixiRenderer.setResolutionProportion(command.proportion)
            },
        )
    }
    async init(componentRenderLayer: RenderLayer<LayoutDesign>) {
        if (this.destroyed) {
            throw new Error('RenderManager cannot be initialized after destroy')
        }
        await this.pixiRenderer.init()
        this.pixiInitialized = true
        if (this.destroyed) {
            this.pixiRenderer.destroy()
            return
        }
        if (this.maxFps !== undefined) {
            // The ticker also lowers minFPS when maxFPS is below it, so a
            // small value such as 2 is valid.
            this.pixiRenderer.app.ticker.maxFPS = this.maxFps
        }
        this.eventMediator.addHandler<ChangeThemeCommand>(
            ChangeThemeCommandLabel,
            async (command) => {
                const theme = command.theme
                const hexColor = parseInt(themes[theme].panelBg.replace('#', ''), 16)
                this.pixiRenderer.app.renderer.background.color = hexColor
                componentRenderLayer.markAsDirty()
            },
        )
        const componentLayer = componentRenderLayer
        this.pixiRenderer.app.stage.addChild(componentLayer.container)

        let frameStart = 0
        let frameSizeData: SizeData | null = null
        let averageRefreshRateFps: number | null = null
        let inputToSubmitMs: number | null = null

        // Pre-render at NORMAL priority, before Pixi's LOW-priority render.
        // A pending resize is therefore drawn immediately and never leaves a
        // cleared canvas for a frame.
        this.pixiRenderer.app.ticker.add(() => {
            if (this.publishMetrics) {
                frameStart = performance.now()
            }
            frameSizeData = this.sizeData
            this.pixiRenderer.applyPendingState(frameSizeData)
            if (this.publishMetrics) {
                // The command handler records the timestamp; this is the first
                // tick that applies the pending state, so the elapsed time is
                // the input-to-submit latency published by the post-render sample.
                inputToSubmitMs = elapsedMsSince(this.pendingInputTimestampMs, performance.now())
            }
            this.pendingInputTimestampMs = null
            componentLayer.requestSize(frameSizeData)
            componentLayer.Draw()
        })

        if (this.publishMetrics) {
            // Post-render at UTILITY priority, after Pixi's LOW-priority render.
            // Measures the whole rendering step: size read, pending state apply,
            // layer draw, and Pixi's render pass.
            this.pixiRenderer.app.ticker.add(
                () => {
                    if (frameSizeData === null) return

                    const frameTimeMs = this.pixiRenderer.app.ticker.elapsedMS
                    const refreshRateFps = frameTimeToRefreshRateFps(frameTimeMs)
                    averageRefreshRateFps = nextAverageRefreshRateFps(
                        averageRefreshRateFps,
                        refreshRateFps,
                    )

                    const performanceMetrics: PerformanceMetrics = {
                        refreshRateFps,
                        averageRefreshRateFps: averageRefreshRateFps ?? 0,
                        frameTimeMs,
                        cpuRenderTimeMs: performance.now() - frameStart,
                        inputToSubmitMs,
                        sizeData: {
                            width: frameSizeData.width,
                            height: frameSizeData.height,
                        },
                        resolution: this.pixiRenderer.resolution,
                        observedAt: new Date(),
                    }
                    this.eventMediator.publish(new GetPerformanceMetrics(performanceMetrics))
                },
                undefined,
                UPDATE_PRIORITY.UTILITY,
            )
        }
    }

    destroy() {
        if (this.destroyed) {
            return
        }
        this.destroyed = true
        if (this.pixiInitialized) {
            this.pixiRenderer.destroy()
        }
    }

    get sizeData() {
        return this.pixiRenderer.sizeData()
    }

    get expectedWidth() {
        const devicePixelRatio = this.pixiRenderer.resolution
        return Math.floor(this.sizeData.width * devicePixelRatio)
    }
}
