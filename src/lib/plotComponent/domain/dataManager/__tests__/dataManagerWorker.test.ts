import { describe, expect, it, vi } from 'vitest'
import { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import {
    DataManagerTerminatedError,
    DataManagerWorkerError,
} from '@/plotComponent/domain/dataManager/dataManager'
import { DataManagerWorker } from '@/plotComponent/domain/dataManager/dataManagerWorker'
import type { FetchDataRequest } from '@/plotComponent/domain/dataManager/requests'

class FakeWorker {
    onmessage: ((event: MessageEvent) => void) | null = null
    onerror: ((event: ErrorEvent) => void) | null = null
    onmessageerror: (() => void) | null = null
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

function getFetchRequest(worker: FakeWorker): FetchDataRequest {
    const request = worker.postMessage.mock.calls[1]?.[0] as FetchDataRequest | undefined
    if (request === undefined) {
        throw new Error('Expected a FetchDataRequest')
    }
    return request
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

describe('DataManagerWorker failures', () => {
    it('rejects a pending request when the worker reports an error response', async () => {
        const { worker, dataManager } = createDataManager()
        const fetchPromise = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)
        const request = getFetchRequest(worker)

        worker.onmessage?.({
            data: {
                type: 'ErrorResponse',
                requestId: request.requestId,
                error: { name: 'UnknownSignalLabelError', message: 'missing' },
            },
        } as MessageEvent)

        await expect(fetchPromise).rejects.toBeInstanceOf(DataManagerWorkerError)
        expect(worker.terminate).not.toHaveBeenCalled()
    })

    it('terminates and rejects every pending request on a fatal worker response', async () => {
        const { worker, dataManager } = createDataManager()
        const first = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)
        const second = dataManager.fetchData(['b'], new ViewPort(0, 10), 100)

        worker.onmessage?.({
            data: {
                type: 'ErrorResponse',
                requestId: null,
                error: { name: 'Error', message: 'init failed' },
            },
        } as MessageEvent)

        await expect(first).rejects.toBeInstanceOf(DataManagerWorkerError)
        await expect(second).rejects.toBeInstanceOf(DataManagerWorkerError)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
    })

    it('rejects a pending request when the worker fails to load', async () => {
        const { worker, dataManager } = createDataManager()
        const fetchPromise = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)

        worker.onerror?.({ message: 'worker failed' } as ErrorEvent)

        await expect(fetchPromise).rejects.toBeInstanceOf(DataManagerWorkerError)
        await expect(
            dataManager.fetchData(['a'], new ViewPort(0, 10), 100),
        ).rejects.toBeInstanceOf(DataManagerWorkerError)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
    })

    it('rejects a pending request when the worker message cannot be deserialized', async () => {
        const { worker, dataManager } = createDataManager()
        const fetchPromise = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)

        worker.onmessageerror?.()

        await expect(fetchPromise).rejects.toBeInstanceOf(DataManagerWorkerError)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
    })

    it('rejects malformed signal payloads instead of resolving them', async () => {
        const { worker, dataManager } = createDataManager()
        const fetchPromise = dataManager.fetchData(['a'], new ViewPort(0, 10), 100)
        const request = getFetchRequest(worker)

        worker.onmessage?.({
            data: {
                type: 'ReceivedRequest',
                requestId: request.requestId,
                signalsData: null,
            },
        } as unknown as MessageEvent)

        await expect(fetchPromise).rejects.toBeInstanceOf(DataManagerWorkerError)
    })

    it('does not create a worker when the signal sources cannot be serialized', () => {
        const worker = new FakeWorker()
        const workerCallback = vi.fn(() => worker as unknown as Worker)
        const manager = new SignalSourceManager()
        vi.spyOn(manager, 'serialize').mockImplementation(() => {
            throw new Error('cannot serialize')
        })

        expect(() => new DataManagerWorker(workerCallback, manager)).toThrow('cannot serialize')
        expect(workerCallback).not.toHaveBeenCalled()
        expect(worker.terminate).not.toHaveBeenCalled()
    })

    it('terminates the worker when initialization cannot be posted', () => {
        const worker = new FakeWorker()
        worker.postMessage.mockImplementation(() => {
            throw new Error('post failed')
        })

        expect(
            () =>
                new DataManagerWorker(
                    () => worker as unknown as Worker,
                    new SignalSourceManager(),
                ),
        ).toThrow(DataManagerWorkerError)
        expect(worker.terminate).toHaveBeenCalledTimes(1)
    })
})
