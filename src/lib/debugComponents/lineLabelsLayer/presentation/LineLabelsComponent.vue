<script setup lang="ts">
import { LineLabelsContainer } from '@/debugComponents/lineLabelsLayer/container/lineLabelsContainer'
import DebugError from '@/debugComponents/shared/DebugError.vue'
import { useDebugContainer } from '@/debugComponents/shared/useDebugContainer'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'
import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge'

const { performanceMetricsRef, bindPerformanceMetrics } = usePerformanceMetricsBridge()

const { htmlContainerRef, initError } = useDebugContainer(
    () => new LineLabelsContainer(),
    (container) => bindPerformanceMetrics(container.eventMediator),
)
</script>

<template>
    <DebugError :message="initError" />
    <div v-if="initError === ''" ref="htmlContainerRef" class="canvas__container"></div>
    <MetricsComponent
        v-if="initError === ''"
        :metrics="performanceMetricsRef"
    ></MetricsComponent>
</template>

<style scoped>
.canvas__container {
    height: 100px;
}
</style>
