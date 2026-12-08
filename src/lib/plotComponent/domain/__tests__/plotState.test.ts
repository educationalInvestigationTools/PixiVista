import { describe, expect, it, vi } from 'vitest'
import type { OneDimNormalizedSignal } from '@/plotComponent/application/types/oneDimNormalizedSignal'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    DataManager,
    DataManagerTerminatedError,
} from '@/plotComponent/domain/dataManager/dataManager'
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

    it('treats an in-flight rejection after disposal as an empty result', async () => {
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
})
