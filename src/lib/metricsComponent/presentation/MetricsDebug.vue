<script setup lang="ts">
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'

const metrics = ref<PerformanceMetrics | undefined>({
    refreshRateFps: 60,
    averageRefreshRateFps: 60,
    frameTimeMs: 16.67,
    cpuRenderTimeMs: 5,
    inputToSubmitMs: 4,
    resolution: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    sizeData: { width: 800, height: 400 },
    observedAt : new Date()
})

const REFRESH_RATE_EMA_ALPHA = 0.1
let averageRefreshRate: number | null = null

let timeoutId: number | undefined
const startTimestamp = Date.now()

function nextDelayMs() {
    return 50 + Math.round(Math.random() * 350)
}

function emitSample() {
    const elapsedSeconds = (Date.now() - startTimestamp) / 1000
    const smoothWave = Math.sin(elapsedSeconds * 3.2)
    const burstWave = Math.max(0, Math.sin(elapsedSeconds * 8.8))
    const randomNoise = Math.random() * 3

    const baseRefreshRate = Math.max(20, Math.min(144, 58 + smoothWave * 24 + randomNoise * 2))
    const frameTimeSpike = Math.random() < 0.08 ? 2.5 : 1
    const frameTime = (1000 / baseRefreshRate) * frameTimeSpike
    const refreshRate = 1000 / frameTime
    averageRefreshRate = averageRefreshRate === null
        ? refreshRate
        : averageRefreshRate + REFRESH_RATE_EMA_ALPHA * (refreshRate - averageRefreshRate)

    const cpuRenderTime = Math.max(1.5, 5 + burstWave * 14 + Math.random() * 2.5)
    // Occasional gaps exercise the null input-to-submit behaviour.
    const inputToSubmit = Math.random() < 0.25
        ? null
        : Number((2 + burstWave * 6 + Math.random() * 4).toFixed(2))

    metrics.value = {
        refreshRateFps: Number(refreshRate.toFixed(2)),
        averageRefreshRateFps: Number(averageRefreshRate.toFixed(2)),
        frameTimeMs: Number(frameTime.toFixed(2)),
        cpuRenderTimeMs: Number(cpuRenderTime.toFixed(2)),
        inputToSubmitMs: inputToSubmit,
        resolution: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        sizeData: {
            width: 680 + Math.round(Math.sin(elapsedSeconds) * 30),
            height: 280,
        },
        observedAt : new Date()
    }

    timeoutId = window.setTimeout(emitSample, nextDelayMs())
}

onMounted(() => {
    timeoutId = window.setTimeout(emitSample, nextDelayMs())
})

onBeforeUnmount(() => {
    if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId)
    }
})
</script>

<template>
    <MetricsComponent
        :metrics="metrics"
        :chart-interval-ms="33"
        :display-interval-ms="1000"
    />
</template>

<style scoped></style>
