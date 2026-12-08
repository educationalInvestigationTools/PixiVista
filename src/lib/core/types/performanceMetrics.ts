import type { SizeData } from '@/core/types/sizeData'

export type PerformanceMetrics = {
    refreshRateFps: number
    averageRefreshRateFps: number
    frameTimeMs: number
    cpuRenderTimeMs: number
    sizeData: SizeData
    resolution: number
    observedAt: Date
}
