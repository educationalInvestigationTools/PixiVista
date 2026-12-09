import type { SignalSourceManager } from "@/plotComponent/application/interfaces/signalSource"
import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal"
import type { ViewPort } from "@/plotComponent/application/types/viewPort"
import {
    DataManagerTerminatedError,
    DataManagerWorkerError,
    type DataManager,
} from "@/plotComponent/domain/dataManager/dataManager"
import type {
    FetchDataRequest,
    InitRequest,
    ReceivedRequest,
    WorkerRequest,
} from "@/plotComponent/domain/dataManager/requests"

type PendingRequest = {
    resolve: (value: OneDimNormalizedSignal[]) => void
    reject: (reason: unknown) => void
}

function createRequestId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function describeWorkerError(error: { name: string; message: string }): string {
    return `${error.name}: ${error.message}`
}

export class DataManagerWorker implements DataManager {
    private worker: Worker
    private pendingRequests: Map<string, PendingRequest> = new Map()
    private terminated = false
    private terminationError: Error = new DataManagerTerminatedError()

    constructor(workerCallback: () => Worker, signalSourcesManager: SignalSourceManager) {
        const serializedSignals = signalSourcesManager.serialize()

        let worker: Worker
        try {
            worker = workerCallback()
        } catch (error) {
            throw new DataManagerWorkerError('Failed to create the data worker', {
                cause: error,
            })
        }

        this.worker = worker
        this.worker.onmessage = this.handleWorkerMessage.bind(this)
        this.worker.onerror = this.handleWorkerError.bind(this)
        this.worker.onmessageerror = this.handleMessageError.bind(this)

        const initRequest: InitRequest = {
            type: 'Init',
            data: serializedSignals,
        }

        try {
            this.worker.postMessage(initRequest)
        } catch (error) {
            this.terminate()
            throw new DataManagerWorkerError('Failed to initialize the data worker', {
                cause: error,
            })
        }
    }

    async fetchData(
        labels: string[],
        viewPort: ViewPort,
        expectedWidth: number,
    ): Promise<OneDimNormalizedSignal[]> {
        if (this.terminated) {
            throw this.terminationError
        }

        const requestId = createRequestId()
        const promise = new Promise<OneDimNormalizedSignal[]>((resolve, reject) => {
            this.pendingRequests.set(requestId, { resolve, reject })
        })
        const fetchDataRequest: FetchDataRequest = {
            type : 'FetchDataRequest',
            requestId : requestId,
            labels: labels,
            viewPort: {
                startSeconds: viewPort.startSeconds,
                lengthSeconds: viewPort.lengthSeconds,
            },
            expectedWidth: expectedWidth,
        }

        try {
            this.worker.postMessage(fetchDataRequest)
        } catch (error) {
            this.failRequest(
                requestId,
                new DataManagerWorkerError('Failed to send a data request to the worker', {
                    cause: error,
                }),
            )
        }

        return promise
    }

    dispose(): void {
        if (this.terminated) {
            return
        }

        this.terminated = true
        this.terminationError = new DataManagerTerminatedError()
        this.terminate()
        this.rejectPending(this.terminationError)
    }

    private handleWorkerMessage(event: MessageEvent<WorkerRequest>) {
        const data = event.data

        if (data.type === 'ReceivedRequest') {
            this.resolveRequest(data)
            return
        }

        if (data.type === 'ErrorResponse') {
            const error = new DataManagerWorkerError(describeWorkerError(data.error))
            if (data.requestId === null) {
                this.terminateWithError(error)
                return
            }
            this.failRequest(data.requestId, error)
            return
        }

        this.terminateWithError(
            new DataManagerWorkerError(
                `Data worker sent an unsupported message type "${data.type}"`,
            ),
        )
    }

    private handleWorkerError(event: ErrorEvent) {
        this.terminateWithError(
            new DataManagerWorkerError(
                event.message === '' ? 'The data worker failed' : event.message,
            ),
        )
    }

    private handleMessageError() {
        this.terminateWithError(
            new DataManagerWorkerError('Failed to deserialize a data worker message'),
        )
    }

    private resolveRequest(data: ReceivedRequest) {
        const pending = this.pendingRequests.get(data.requestId)
        if (pending === undefined) {
            return
        }

        if (!Array.isArray(data.signalsData)) {
            this.failRequest(
                data.requestId,
                new DataManagerWorkerError('Data worker returned an invalid signal payload'),
            )
            return
        }

        this.pendingRequests.delete(data.requestId)
        pending.resolve(data.signalsData)
    }

    private failRequest(requestId: string, error: unknown) {
        const pending = this.pendingRequests.get(requestId)
        if (pending === undefined) {
            return
        }

        this.pendingRequests.delete(requestId)
        pending.reject(error)
    }

    private terminateWithError(error: DataManagerWorkerError) {
        if (this.terminated) {
            return
        }

        this.terminated = true
        this.terminationError = error
        this.terminate()
        this.rejectPending(error)
    }

    private rejectPending(error: unknown) {
        const pendingRequests = [...this.pendingRequests.values()]
        this.pendingRequests.clear()
        for (const pending of pendingRequests) {
            pending.reject(error)
        }
    }

    private terminate() {
        this.worker.onmessage = null
        this.worker.onerror = null
        this.worker.onmessageerror = null
        this.worker.terminate()
    }
}
