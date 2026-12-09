import { describe, expect, it, vi } from 'vitest'
import type { OneDimNormalizedSignal } from '@/plotComponent/application/types/oneDimNormalizedSignal'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    DataManager,
    DataManagerTerminatedError,
} from '@/plotComponent/domain/dataManager/dataManager'
import {
    INITIAL_VIEW_PORT_LENGTH_SECONDS,
    INITIAL_VIEW_PORT_START_SECONDS,
} from '@/plotComponent/domain/initialViewPort'
import { PlotState } from '@/plotComponent/domain/plotState'

class FakeDataManager extends DataManager {
    fetchData = vi.fn(
        async (
            _labels: string[],
            _viewPort: ViewPort,
            _expectedWidth: number,
        ): Promise<OneDimNormalizedSignal[]> => [],
    )
    dispose = vi.fn()
}

describe('PlotState disposal', () => {
    it('disposes its data manager once and makes future fetches empty', async () => {
        const dataManager = new FakeDataManager()
        const state = new PlotState(dataManager)

        state.dispose()
        state.dispose()

        const result = await state.fetchData(['a'], new ViewPort(0, 10), 100)

        expect(result).toEqual([])
        expect(dataManager.fetchData).not.toHaveBeenCalled()
        expect(dataManager.dispose).toHaveBeenCalledTimes(1)
    })

    it('treats an in-flight termination after disposal as an empty result', async () => {
        const dataManager = new FakeDataManager()
        let rejectFetch!: (reason: unknown) => void
        dataManager.fetchData.mockImplementationOnce(
            () =>
                new Promise<OneDimNormalizedSignal[]>((_resolve, reject) => {
                    rejectFetch = reject
                }),
        )
        const state = new PlotState(dataManager)

        const fetchPromise = state.fetchData(['a'], new ViewPort(0, 10), 100)
        state.dispose()
        rejectFetch(new DataManagerTerminatedError())

        await expect(fetchPromise).resolves.toEqual([])
    })

    it('propagates non-termination errors that settle after disposal', async () => {
        const dataManager = new FakeDataManager()
        let rejectFetch!: (reason: unknown) => void
        dataManager.fetchData.mockImplementationOnce(
            () =>
                new Promise<OneDimNormalizedSignal[]>((_resolve, reject) => {
                    rejectFetch = reject
                }),
        )
        const state = new PlotState(dataManager)

        const fetchPromise = state.fetchData(['a'], new ViewPort(0, 10), 100)
        state.dispose()
        rejectFetch(new Error('unexpected failure'))

        await expect(fetchPromise).rejects.toThrow('unexpected failure')
    })
})

describe('PlotState viewport ownership', () => {
    it('starts from the shared initial viewport', () => {
        const state = new PlotState(new FakeDataManager())

        expect(state.ViewPort.startSeconds).toBe(INITIAL_VIEW_PORT_START_SECONDS)
        expect(state.ViewPort.lengthSeconds).toBe(INITIAL_VIEW_PORT_LENGTH_SECONDS)
    })

    it('copies the viewport instead of sharing the caller instance', async () => {
        const state = new PlotState(new FakeDataManager())
        const viewPort = new ViewPort(2, 5)

        await state.changeViewPort(viewPort)
        viewPort.startSeconds = 9
        viewPort.lengthSeconds = 10

        expect(state.ViewPort.startSeconds).toBe(2)
        expect(state.ViewPort.lengthSeconds).toBe(5)
    })
})
