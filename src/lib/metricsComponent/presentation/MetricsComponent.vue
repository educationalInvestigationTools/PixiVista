<script setup lang="ts">
import { ChangeThemeCommand } from '@/application/commands/changeThemeCommand';
import type { PerformanceMetrics } from '@/core/types/performanceMetrics';
import { AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand';
import { MetricsContainer } from '@/metricsComponent/domain/metricsContainer';
import { normalizeMetricsDisplayIntervalMs } from '@/metricsComponent/domain/metricsDisplay';
import { useThrottledMetricsDisplay } from '@/metricsComponent/presentation/utils/useThrottledMetricsDisplay';
import { computed, onMounted, watch, onBeforeUnmount, ref } from 'vue';



const props = defineProps<{
    metrics?: PerformanceMetrics
    /**
     * How often the header and charts repaint. Data keeps being sampled every
     * frame; this only throttles what the user sees. Read at mount time.
     */
    displayIntervalMs?: number
}>()

const htmlContainerRef = ref<HTMLDivElement | null>(null)
let metricsContainer: MetricsContainer | null = null

const displayIntervalMs = normalizeMetricsDisplayIntervalMs(props.displayIntervalMs)
const display = useThrottledMetricsDisplay(displayIntervalMs)

function formatMetricsReadout(metrics: PerformanceMetrics) {
    return `FPS ${metrics.averageRefreshRateFps.toFixed(1)} · Frame ${metrics.frameTimeMs.toFixed(1)} ms · CPU ${metrics.cpuRenderTimeMs.toFixed(1)} ms`
}

function formatSizeInfo(metrics: PerformanceMetrics) {
    return `Resolution ${Math.round(metrics.sizeData.width)} x ${Math.round(metrics.sizeData.height)}, DPR ${metrics.resolution.toFixed(2)}`
}

const metricsReadout = computed(() => {
    const metrics = display.displayed.value
    return metrics === undefined ? 'Waiting for metrics...' : formatMetricsReadout(metrics)
})

const sizeInfo = computed(() => {
    const metrics = display.displayed.value
    return metrics === undefined ? '' : formatSizeInfo(metrics)
})

function handleThemeChanged(event: Event) {
    const theme = (event as CustomEvent).detail.theme
    metricsContainer?.eventMediator.publish(new ChangeThemeCommand(theme))
}

onMounted(async () => {
    if (!htmlContainerRef.value) {
        return
    }

    metricsContainer = new MetricsContainer()
    await metricsContainer.init(
        htmlContainerRef.value,
        displayIntervalMs,
    )

    if (props.metrics) {
        display.push(props.metrics)
    }
    display.start()

    window.addEventListener('themechanged', handleThemeChanged)
})

watch(
    () => props.metrics,
    async (metricsValue) => {
        if (!metricsValue || !metricsContainer) {
            return
        }

        // Keep the data path at full sampling rate. Only the displayed sample
        // is throttled by useThrottledMetricsDisplay.
        display.push(metricsValue)
        await metricsContainer.eventMediator.publish(
            new AddPerformanceMetricsCommand(metricsValue),
        )
    },
)



onBeforeUnmount(async () => {
    display.stop()
    window.removeEventListener('themechanged', handleThemeChanged)
    if (!metricsContainer) {
        return
    }
    await metricsContainer.destroy()
    metricsContainer = null
})
</script>

<template>
    <div class="metrics__shell">
        <div class="metrics__header">
            <div class="metrics__readout">{{ metricsReadout }}</div>
            <div v-if="sizeInfo" class="metrics__resolution">{{ sizeInfo }}</div>
        </div>
        <div ref="htmlContainerRef" class="metrics__canvas"></div>
    </div>
</template>

<style scoped>
.metrics__shell {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: var(--ui-panel-border);
    background: var(--ui-panel-bg);
}

.metrics__header {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--ui-text-primary);
    font-family: var(--ui-font-mono);
    letter-spacing: 0.5px;
}

.metrics__readout {
    font-size: 16px;
}

.metrics__resolution {
    color: var(--ui-text-muted);
    font-size: 12px;
}

.metrics__canvas {
    width: 100%;
    height: 280px;
}
</style>
