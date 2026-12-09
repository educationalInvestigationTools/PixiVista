<script setup lang="ts">
import { GridContainer } from '@/debugComponents/gridLayer/container/gridContainer'
import DebugError from '@/debugComponents/shared/DebugError.vue'
import { useDebugContainer } from '@/debugComponents/shared/useDebugContainer'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'
import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge'

const { performanceMetricsRef, bindPerformanceMetrics } = usePerformanceMetricsBridge()

const { htmlContainerRef, initError } = useDebugContainer(
    () => new GridContainer(),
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
    height: 200px;
}
</style>
