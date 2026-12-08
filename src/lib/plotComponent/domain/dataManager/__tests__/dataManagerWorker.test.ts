import { describe, expect, it, vi } from 'vitest'
import { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import { DataManagerTerminatedError } from '@/plotComponent/domain/dataManager/dataManager'
import { DataManagerWorker } from '@/plotComponent/domain/dataManager/dataManagerWorker'

class FakeWorker {
    onmessage: ((event: MessageEvent) => void) | null = null
    postMessage = vi.fn()
    terminate = vi.fn()
}

function createDataManager() {
    const worker = new FakeWorker()
    const dataManager = new DataManagerWorker(
        () => worker as unknown as Worker,
        new SignalSourceManager(),
    )
    return { worker, dataManager }
}

describe('DataManagerWorker disposal', () => {
    it('rejects new work after disposal', async () => {
        const { worker, dataManager } = createDataManager()

        dataManager.dispose()

        await expect(
            dataManager.fetchData(['a'], new ViewPort(0, 10), 100),
        ).rejects.toBeInstanceOf(DataManagerTerminatedError)
        expect(worker.postMessage).toHaveBeenCalledTimes(1)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
    })

    it('rejects in-flight work and terminates the worker once', async () => {
        const { worker, dataManager } = createDataManager()
        const fetchPromise = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)

        dataManager.dispose()
        dataManager.dispose()

        await expect(fetchPromise).rejects.toBeInstanceOf(DataManagerTerminatedError)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
        expect(worker.onmessage).toBeNull()
    })
})
