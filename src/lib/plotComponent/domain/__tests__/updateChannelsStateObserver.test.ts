import { describe, expect, it, vi } from 'vitest'
import type { OneDimNormalizedSignal } from '@/plotComponent/application/types/oneDimNormalizedSignal'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import type { ComponentLayerLogicApi } from '@/plotComponent/domain/plotComponentLayerApi'
import type { PlotState } from '@/plotComponent/domain/plotState'
import type { RenderManager } from '@/core/rendering/renderManager'
import { RenderDependencies } from '@/plotComponent/domain/renderDependencies'
import { UpdateChannelsStateObserver } from '@/plotComponent/domain/updateChannelsStateObserver'

function buildSignal(): OneDimNormalizedSignal {
    return {
        label: 'a',
        xSignal: {
            values: new Float32Array([0, 1]),
            minMaxValues: { min: 0, max: 1 },
        },
        ySignal: {
            values: new Float32Array([0, 1]),
            minMaxValues: { min: 0, max: 1 },
        },
    }
}

function buildObserver() {
    const resolvers: Array<(signals: OneDimNormalizedSignal[]) => void> = []
    const fetchData = vi.fn(
        () =>
            new Promise<OneDimNormalizedSignal[]>((resolve) => {
                resolvers.push(resolve)
            }),
    )
    const updateSignalData = vi.fn(async () => {})
    const onError = vi.fn()
    const plotState = {
        ViewPort: new ViewPort(0, 10),
        fetchData,
    } as unknown as PlotState
    const renderManager = { expectedWidth: 100 } as unknown as RenderManager
    const componentApi = {
        VisibleChannels: ['a'],
        updateSignalData,
    } as unknown as ComponentLayerLogicApi
    const observer = new UpdateChannelsStateObserver(
        plotState,
        renderManager,
        componentApi,
        onError,
    )
    return { observer, resolvers, updateSignalData, onError }
}

async function initializeObserver(
    observer: UpdateChannelsStateObserver,
    resolvers: Array<(signals: OneDimNormalizedSignal[]) => void>,
) {
    const initialization = observer.init()
    await vi.waitFor(() => expect(resolvers).toHaveLength(1))
    resolvers.shift()!([])
    await initialization
}

async function update(
    observer: UpdateChannelsStateObserver,
    resolvers: Array<(signals: OneDimNormalizedSignal[]) => void>,
    signal: OneDimNormalizedSignal,
) {
    const updatePromise = observer.update(
        new RenderDependencies(new ViewPort(0, 10), ['a'], 100),
    )
    await vi.waitFor(() => expect(resolvers).toHaveLength(1))
    resolvers.shift()!([signal])
    await updatePromise
}

describe('UpdateChannelsStateObserver', () => {
    it('applies fetched data while active', async () => {
        const { observer, resolvers, updateSignalData, onError } = buildObserver()
        await initializeObserver(observer, resolvers)
        const signal = buildSignal()

        await update(observer, resolvers, signal)

        expect(updateSignalData).toHaveBeenCalledWith([signal])
        expect(onError).not.toHaveBeenCalled()
        await observer.destroy()
    })

    it('drops an in-flight result after destroy', async () => {
        const { observer, resolvers, updateSignalData } = buildObserver()
        await initializeObserver(observer, resolvers)
        updateSignalData.mockClear()

        const updatePromise = observer.update(
            new RenderDependencies(new ViewPort(0, 10), ['a'], 100),
        )
        await vi.waitFor(() => expect(resolvers).toHaveLength(1))
        await observer.destroy()
        resolvers.shift()!([buildSignal()])
        await updatePromise

        expect(updateSignalData).not.toHaveBeenCalled()
    })
})
