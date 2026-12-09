<script setup lang="ts">
import { useEventListener, useIntervalFn } from '@vueuse/core'
import type { Point2D } from '@/core/types/point2D'
import { ChangeAllCellsTextCommand } from '@/debugComponents/labelsLayer/application/commands/changeAllCellsTextCommand'
import { ChangeCellTextCommand } from '@/debugComponents/labelsLayer/application/commands/changeCellTextCommand'
import { LabelsContainer } from '@/debugComponents/labelsLayer/container/labelsContainer'
import DebugError from '@/debugComponents/shared/DebugError.vue'
import { generateRandomString } from '@/debugComponents/shared/randomString'
import { useDebugContainer } from '@/debugComponents/shared/useDebugContainer'
import { usePerformanceMetricsBridge } from '@/metricsComponent/presentation/utils/usePerformanceMetricsBridge'
import MetricsComponent from '@/metricsComponent/presentation/MetricsComponent.vue'
import { ref } from 'vue'

const { performanceMetricsRef, bindPerformanceMetrics } = usePerformanceMetricsBridge()
const toggleAllText = ref<boolean>(false)

const { htmlContainerRef, containerRef, initError } = useDebugContainer(
    () => new LabelsContainer(),
    (container) => {
        bindPerformanceMetrics(container.eventMediator)
        startPeriodicUpdate()
    },
)

const { resume: startPeriodicUpdate } = useIntervalFn(
    () => {
        if (toggleAllText.value) {
            toggleChangeAllStrings()
        }
    },
    200,
    { immediate: false },
)

useEventListener(htmlContainerRef, 'pointerdown', handlePointerDown)

function toggleChangeStringOnCell(posData: Point2D) {
    const randomString = generateRandomString(100, 200)
    void containerRef.value?.eventMediator
        .publish(new ChangeCellTextCommand(randomString, posData))
        .catch((error) => {
            console.error('Failed to publish a debug cell change', error)
        })
}

function toggleChangeAllStrings() {
    void containerRef.value?.eventMediator
        .publish(new ChangeAllCellsTextCommand())
        .catch((error) => {
            console.error('Failed to publish a debug cell update', error)
        })
}

function handlePointerDown(event: PointerEvent) {
    const canvas = htmlContainerRef.value
    if (!canvas) {
        return
    }

    const rect = canvas.getBoundingClientRect()
    const positionData: Point2D = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
    }

    toggleChangeStringOnCell(positionData)
}
</script>

<template>
    <DebugError :message="initError" />
    <input
        v-if="initError === ''"
        type="checkbox"
        :checked="toggleAllText"
        @change="(event) => {
            const target = event.target as HTMLInputElement
            toggleAllText = target.checked
        }"
    >
    <div v-if="initError === ''" ref="htmlContainerRef" class="canvas__container"></div>
    <MetricsComponent
        v-if="initError === ''"
        :metrics="performanceMetricsRef"
    ></MetricsComponent>
</template>

<style scoped>
.canvas__container {
    height: 600px;
}
</style>
