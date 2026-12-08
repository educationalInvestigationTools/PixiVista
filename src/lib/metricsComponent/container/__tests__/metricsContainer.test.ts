// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DestroyCommandEventLabel } from '@/application/commands/destroyCommand'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { MetricsContainer } from '@/metricsComponent/container/metricsContainer'
import {
    MetricsChartIntervalError,
    MetricsDisplayIntervalError,
} from '@/metricsComponent/domain/metricsDisplay'
import type { EventMediator } from '@/utils/eventMediator'

const mocks = vi.hoisted(() => ({
    renderManagerInit: vi.fn(async () => {}),
    renderManagerDestroy: vi.fn(),
    renderManagerCtor: vi.fn(),
    updateCharts: vi.fn(),
    componentDestroy: vi.fn(),
}))

vi.mock('@/core/rendering/renderManager', () => ({
    RenderManager: class {
        constructor(...args: unknown[]) {
            mocks.renderManagerCtor(...args)
            const mediator = args[1] as EventMediator
            mediator.addHandler(DestroyCommandEventLabel, async () => {
                mocks.renderManagerDestroy()
            })
        }
        init = mocks.renderManagerInit
        destroy = mocks.renderManagerDestroy
    },
}))

vi.mock('@/metricsComponent/domain/metricsComponentApi', () => ({
    MetricsComponentApi: class {
        Component = {}
        updateCharts = mocks.updateCharts

        constructor(mediator: EventMediator) {
            mediator.addHandler(DestroyCommandEventLabel, async () => {
                mocks.componentDestroy()
            })
        }
    },
}))

function buildMetrics(observedAtMs: number): PerformanceMetrics {
    return {
        refreshRateFps: 60,
        averageRefreshRateFps: 60,
        frameTimeMs: 16.67,
        cpuRenderTimeMs: 0.5,
        inputToSubmitMs: null,
        sizeData: { width: 800, height: 400 },
        resolution: 2,
        observedAt: new Date(observedAtMs),
    }
}

function buildElement(): HTMLElement {
    const element = document.createElement('div')
    element.appendChild(document.createElement('canvas'))
    return element
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
})

afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
})

describe('MetricsContainer lifecycle', () => {
    it('initializes once, displays the initial sample, and destroys once', async () => {
        const onDisplay = vi.fn()
        const initial = buildMetrics(1_000)
        const element = buildElement()
        const container = new MetricsContainer({
            displayIntervalMs: 1000,
            onDisplay,
            initialMetrics: initial,
        })

        await container.init(element)

        expect(mocks.renderManagerInit).toHaveBeenCalledTimes(1)
        expect(mocks.updateCharts).toHaveBeenCalledTimes(1)
        expect(onDisplay).toHaveBeenCalledWith(initial)
        expect(vi.getTimerCount()).toBe(1)

        const constructorArgs = mocks.renderManagerCtor.mock.calls[0]!
        expect(constructorArgs[0]).toBe(element)
        expect(constructorArgs[1]).toBe(container.eventMediator)
        expect(constructorArgs[2]).toEqual({ maxFps: 31, publishMetrics: false })

        const next = buildMetrics(2_000)
        await container.eventMediator.publish(new AddPerformanceMetricsCommand(next))
        await vi.advanceTimersByTimeAsync(33)

        // The chart follows the sample immediately, but the numeric readout
        // is still inside its one-second throttle window.
        expect(mocks.updateCharts).toHaveBeenCalledTimes(2)
        expect(onDisplay).toHaveBeenLastCalledWith(initial)

        await vi.advanceTimersByTimeAsync(957)
        const later = buildMetrics(3_000)
        await container.eventMediator.publish(new AddPerformanceMetricsCommand(later))
        await vi.advanceTimersByTimeAsync(33)

        expect(mocks.updateCharts).toHaveBeenCalledTimes(3)
        expect(onDisplay).toHaveBeenLastCalledWith(later)

        await container.destroy()
        await container.destroy()

        expect(mocks.renderManagerDestroy).toHaveBeenCalledTimes(1)
        expect(mocks.componentDestroy).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('rejects a second init after the container is ready', async () => {
        const container = new MetricsContainer({ displayIntervalMs: 1000 })
        const element = buildElement()
        await container.init(element)

        await expect(container.init(element)).rejects.toThrow(/cannot be initialized from state/)

        await container.destroy()
    })

    it('displays the first live sample immediately when no initial metrics are provided', async () => {
        const onDisplay = vi.fn()
        const container = new MetricsContainer({
            displayIntervalMs: 1000,
            onDisplay,
        })
        await container.init(buildElement())

        expect(onDisplay).not.toHaveBeenCalled()
        const first = buildMetrics(2_000)
        await container.eventMediator.publish(new AddPerformanceMetricsCommand(first))
        await vi.advanceTimersByTimeAsync(0)

        expect(onDisplay).toHaveBeenCalledWith(first)
        expect(mocks.updateCharts).toHaveBeenCalledTimes(2)

        await container.destroy()
    })

    it('rejects an invalid display interval before creating a renderer', () => {
        expect(
            () =>
                new MetricsContainer({
                    displayIntervalMs: 10,
                }),
        ).toThrow(MetricsDisplayIntervalError)
        expect(mocks.renderManagerCtor).not.toHaveBeenCalled()
    })

    it('rejects an invalid chart interval before creating a renderer', () => {
        expect(
            () =>
                new MetricsContainer({
                    chartIntervalMs: 10,
                }),
        ).toThrow(MetricsChartIntervalError)
        expect(mocks.renderManagerCtor).not.toHaveBeenCalled()
    })
})
