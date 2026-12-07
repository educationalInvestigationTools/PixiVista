<script setup lang="ts">
import { ChangeThemeCommand } from '@/application/commands/changeThemeCommand';
import { DestroyCommand } from '@/application/commands/destroyCommand';
import type { PerformanceMetrics } from '@/core/types/performanceMetrics';
import { AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand';
import { MetricsContainer } from '@/metricsComponent/domain/metricsContainer';
import { ref, onMounted, watch, onBeforeUnmount } from 'vue';



const props = defineProps<{
    metrics?: PerformanceMetrics
}>()

const htmlContainerRef = ref<HTMLDivElement | null>(null)
let metricsContainer: MetricsContainer | null = null

const metricsReadout = ref('Waiting for metrics...')
const sizeInfo = ref('')

function formatMetricsReadout(metrics: PerformanceMetrics) {
    return `FPS ${metrics.averageRefreshRateFps.toFixed(1)} · Frame ${metrics.frameTimeMs.toFixed(1)} ms · CPU ${metrics.cpuRenderTimeMs.toFixed(1)} ms`
}

function formatSizeInfo(metrics: PerformanceMetrics) {
    return `Resolution ${Math.round(metrics.sizeData.width)} x ${Math.round(metrics.sizeData.height)}, DPR ${metrics.resolution.toFixed(2)}`
}

onMounted(async () => {
    if (!htmlContainerRef.value) {
        return
    }

    metricsContainer = new MetricsContainer()
    await metricsContainer.init(
        htmlContainerRef.value,
    )

    if (props.metrics) {
        await metricsContainer.eventMediator.publish(new AddPerformanceMetricsCommand(props.metrics))
        metricsReadout.value = formatMetricsReadout(props.metrics)
        sizeInfo.value = formatSizeInfo(props.metrics)
    }

    window.addEventListener('themechanged', (event) => {
        const theme = (event as CustomEvent).detail.theme
        metricsContainer?.eventMediator.publish(new ChangeThemeCommand(theme))
    })
})

watch(
    () => props.metrics,
    async (metricsValue) => {
        if (!metricsValue || !metricsContainer) {
            return
        }

        await metricsContainer.eventMediator.publish(
            new AddPerformanceMetricsCommand(metricsValue),
        )

        metricsReadout.value = formatMetricsReadout(metricsValue)
        sizeInfo.value = formatSizeInfo(metricsValue)
    },
)



onBeforeUnmount(async () => {
    if (!metricsContainer) {
        return
    }
    await metricsContainer.eventMediator.publish(new DestroyCommand())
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
