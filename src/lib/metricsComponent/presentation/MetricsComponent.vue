<script setup lang="ts">
import { ChangeThemeCommand } from '@/application/commands/changeThemeCommand'
import { ContainerDestroyedDuringInitError } from '@/core/componentContainer'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { MetricsContainer } from '@/metricsComponent/container/metricsContainer'
import {
    MetricsChartIntervalError,
    MetricsDisplayIntervalError,
} from '@/metricsComponent/domain/metricsDisplay'
import { computed, onMounted, watch, onBeforeUnmount, ref, shallowRef } from 'vue'

const props = defineProps<{
    metrics?: PerformanceMetrics
    /**
     * Cadence for the rolling chart lines. Lower values make the window
     * scroll more smoothly. Data keeps being sampled every frame.
     * Applied when the panel mounts; later changes are ignored.
     */
    chartIntervalMs?: number
    /**
     * Cadence for the header readout and legend numbers. Raise it when the
     * values change too fast to read. Data keeps being sampled every frame.
     * Applied when the panel mounts; later changes are ignored.
     */
    displayIntervalMs?: number
}>()

const htmlContainerRef = ref<HTMLDivElement | null>(null)
let metricsContainer: MetricsContainer | null = null
let disposed = false

const initError = ref('')
const displayedMetrics = shallowRef<PerformanceMetrics | undefined>(undefined)

function displayMetrics(metrics: PerformanceMetrics) {
    if (disposed) {
        return
    }
    displayedMetrics.value = metrics
}

function formatMetricsReadout(metrics: PerformanceMetrics) {
    return `FPS ${metrics.averageRefreshRateFps.toFixed(1)} · Frame ${metrics.frameTimeMs.toFixed(1)} ms · CPU ${metrics.cpuRenderTimeMs.toFixed(1)} ms`
}

function formatSizeInfo(metrics: PerformanceMetrics) {
    return `Resolution ${Math.round(metrics.sizeData.width)} x ${Math.round(metrics.sizeData.height)}, DPR ${metrics.resolution.toFixed(2)}`
}

function formatMetricsError(error: Error): string {
    return `Metrics unavailable: ${error.message}`
}

const metricsReadout = computed(() => {
    if (initError.value !== '') {
        return initError.value
    }
    const metrics = displayedMetrics.value
    return metrics === undefined ? 'Waiting for metrics...' : formatMetricsReadout(metrics)
})

const sizeInfo = computed(() => {
    if (initError.value !== '') {
        return ''
    }
    const metrics = displayedMetrics.value
    return metrics === undefined ? '' : formatSizeInfo(metrics)
})

function handleThemeChanged(event: Event) {
    const theme = (event as CustomEvent).detail.theme
    void metricsContainer?.eventMediator.publish(new ChangeThemeCommand(theme)).catch((error) => {
        console.error('Failed to publish metrics theme change', error)
    })
}

onMounted(async () => {
    if (!htmlContainerRef.value) {
        return
    }

    let container: MetricsContainer | null = null
    try {
        container = new MetricsContainer({
            chartIntervalMs: props.chartIntervalMs,
            displayIntervalMs: props.displayIntervalMs,
            onDisplay: displayMetrics,
            onError: (error) => {
                console.error('Metrics observer failed', error)
                initError.value = formatMetricsError(error)
            },
            initialMetrics: props.metrics,
        })
        metricsContainer = container
        await container.init(htmlContainerRef.value)
    } catch (error) {
        metricsContainer = null
        if (
            error instanceof MetricsChartIntervalError ||
            error instanceof MetricsDisplayIntervalError
        ) {
            initError.value = 'Invalid metrics interval'
            return
        }
        if (error instanceof ContainerDestroyedDuringInitError) {
            return
        }
        throw error
    }

    if (disposed) {
        metricsContainer = null
        await container.destroy()
        return
    }

    window.addEventListener('themechanged', handleThemeChanged)
})

watch(
    () => props.metrics,
    async (metricsValue) => {
        if (!metricsValue || !metricsContainer) {
            return
        }

        try {
            await metricsContainer.eventMediator.publish(
                new AddPerformanceMetricsCommand(metricsValue),
            )
        } catch (error) {
            console.error('Failed to publish metrics sample', error)
        }
    },
)

onBeforeUnmount(() => {
    disposed = true
    window.removeEventListener('themechanged', handleThemeChanged)
    const container = metricsContainer
    metricsContainer = null
    if (container) {
        void container.destroy().catch((error) => {
            console.error('Failed to destroy metrics panel', error)
        })
    }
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
