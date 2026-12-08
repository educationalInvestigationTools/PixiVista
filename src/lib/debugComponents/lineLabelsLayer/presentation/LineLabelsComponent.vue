<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge';
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue';
import { LineLabelsContainer } from '@/debugComponents/lineLabelsLayer/container/lineLabelsContainer';

const htmlContainerRef = ref<HTMLDivElement | null>(null)

const {
    performanceMetricsRef,
    bindPerformanceMetrics,
} = usePerformanceMetricsBridge()
let lineLabelContainer: LineLabelsContainer | null = null


onMounted(async () => {
    if (!htmlContainerRef.value) {
        return
    }
    lineLabelContainer = new LineLabelsContainer()
    await lineLabelContainer.init(htmlContainerRef.value)

    const eventMediator = lineLabelContainer.eventMediator
    bindPerformanceMetrics(eventMediator)
})

onBeforeUnmount(async () => {
    await lineLabelContainer?.destroy()
})

</script>

<template>
    <div ref="htmlContainerRef" class="canvas__container"></div>
    <MetricsComponent :metrics="performanceMetricsRef"></MetricsComponent>
</template>


<style scoped>

.canvas__container {
    height : 100px;
}

</style>
