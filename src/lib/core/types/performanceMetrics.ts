import type { SizeData } from '@/core/types/sizeData'

export type PerformanceMetrics = {
    refreshRateFps: number
    averageRefreshRateFps: number
    frameTimeMs: number
    cpuRenderTimeMs: number
    inputToSubmitMs: number | null
    sizeData: SizeData
    resolution: number
    observedAt: Date
}
