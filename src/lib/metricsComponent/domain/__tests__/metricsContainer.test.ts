// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PerformanceMetrics } from '@/core/types/performanceMetrics'
import { AddPerformanceMetricsCommand } from '@/metricsComponent/application/commands/addPerformanceMetricsCommand'
import { MetricsContainer } from '@/metricsComponent/domain/metricsContainer'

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
        }
        init = mocks.renderManagerInit
        destroy = mocks.renderManagerDestroy
    },
}))

vi.mock('@/metricsComponent/domain/metricsComponentApi', () => ({
    MetricsComponentApi: class {
        Component = { destroy: mocks.componentDestroy }
        updateCharts = mocks.updateCharts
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
        const container = new MetricsContainer()
        const onDisplay = vi.fn()
        const initial = buildMetrics(1_000)
        const element = buildElement()

        await container.init({
            htmlElement: element,
            displayIntervalMs: 1000,
            onDisplay,
            initialMetrics: initial,
        })

        expect(mocks.renderManagerInit).toHaveBeenCalledTimes(1)
        expect(mocks.updateCharts).toHaveBeenCalledTimes(1)
        expect(onDisplay).toHaveBeenCalledWith(initial)
        expect(vi.getTimerCount()).toBe(1)

        const constructorArgs = mocks.renderManagerCtor.mock.calls[0]!
        expect(constructorArgs[0]).toBe(element)
        expect(constructorArgs[1]).toBe(container.eventMediator)
        expect(constructorArgs[2]).toEqual({ maxFps: 2, publishMetrics: false })

        const next = buildMetrics(2_000)
        await container.eventMediator.publish(new AddPerformanceMetricsCommand(next))
        await vi.advanceTimersByTimeAsync(1000)

        expect(mocks.updateCharts).toHaveBeenCalledTimes(2)
        expect(onDisplay).toHaveBeenLastCalledWith(next)

        await container.destroy()
        await container.destroy()

        expect(mocks.renderManagerDestroy).toHaveBeenCalledTimes(1)
        expect(mocks.componentDestroy).toHaveBeenCalledTimes(1)
        expect(vi.getTimerCount()).toBe(0)
    })

    it('rejects a second init while initialized', async () => {
        const container = new MetricsContainer()
        const element = buildElement()
        await container.init({
            htmlElement: element,
            displayIntervalMs: 1000,
            initialMetrics: buildMetrics(1_000),
        })

        await expect(
            container.init({ htmlElement: element, displayIntervalMs: 1000 }),
        ).rejects.toThrow(/requires an idle container/)

        await container.destroy()
    })

    it('is safe to destroy before init and rejects init afterwards', async () => {
        const container = new MetricsContainer()
        await container.destroy()

        expect(mocks.renderManagerDestroy).not.toHaveBeenCalled()
        await expect(container.init({ htmlElement: buildElement() })).rejects.toThrow(
            /requires an idle container/,
        )
    })

    it('displays the first live sample immediately when no initial metrics are provided', async () => {
        const container = new MetricsContainer()
        const onDisplay = vi.fn()
        const element = buildElement()
        await container.init({
            htmlElement: element,
            displayIntervalMs: 1000,
            onDisplay,
        })

        expect(onDisplay).not.toHaveBeenCalled()
        const first = buildMetrics(2_000)
        await container.eventMediator.publish(new AddPerformanceMetricsCommand(first))
        await vi.advanceTimersByTimeAsync(0)

        expect(onDisplay).toHaveBeenCalledWith(first)
        expect(mocks.updateCharts).toHaveBeenCalledTimes(2)

        await container.destroy()
    })
})
