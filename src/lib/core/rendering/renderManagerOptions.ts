export type RenderManagerOptions = {
    /** Positive ticker cap; omit to leave Pixi's default (uncapped). */
    maxFps?: number
    /**
     * Whether the renderer publishes its own performance samples. The main
     * plot uses them; the metrics panel does not and can skip the post-render
     * work.
     */
    publishMetrics?: boolean
}

export function normalizeMaxFps(maxFps?: number): number | undefined {
    if (maxFps === undefined) {
        return undefined
    }
    if (!Number.isFinite(maxFps) || maxFps <= 0) {
        throw new RangeError(`Invalid renderer maxFps: ${maxFps}`)
    }
    return maxFps
}
