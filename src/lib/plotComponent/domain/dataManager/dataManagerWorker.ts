import type { SignalSourceManager } from "@/plotComponent/application/interfaces/signalSource"
import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal"
import type { ViewPort } from "@/plotComponent/application/types/viewPort"
import { DataManagerTerminatedError, type DataManager } from "@/plotComponent/domain/dataManager/dataManager"
import type { InitRequest, FetchDataRequest, ReceivedRequest } from "@/plotComponent/domain/dataManager/requests"

type PendingRequest = {
    resolve: (value: OneDimNormalizedSignal[]) => void
    reject: (reason: unknown) => void
}

function createRequestId(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export class DataManagerWorker implements DataManager {
    private worker: Worker
    private pendingRequests: Map<string, PendingRequest> = new Map()
    private terminated = false

    constructor(workerCallback: () => Worker, signalSourcesManager: SignalSourceManager) {
        this.worker = workerCallback()
        this.worker.onmessage = this.handleWorkerMessage.bind(this)

        const initRequest: InitRequest = {
            type: 'Init',
            data: signalSourcesManager.serialize()
        }
        this.worker.postMessage(initRequest)
    }

    async fetchData(
        labels: string[],
        viewPort: ViewPort,
        expectedWidth: number,
    ): Promise<OneDimNormalizedSignal[]> {
        if (this.terminated) {
            throw new DataManagerTerminatedError()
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
        this.worker.postMessage(fetchDataRequest)
        return promise
    }

    dispose(): void {
        if (this.terminated) {
            return
        }

        this.terminated = true
        this.worker.onmessage = null
        this.worker.terminate()

        const error = new DataManagerTerminatedError()
        for (const pending of this.pendingRequests.values()) {
            pending.reject(error)
        }
        this.pendingRequests.clear()
    }

    private handleWorkerMessage(event: MessageEvent<ReceivedRequest>) {
        const { requestId, signalsData } = event.data
        const pending = this.pendingRequests.get(requestId)
        if (pending) {
            pending.resolve(signalsData)
            this.pendingRequests.delete(requestId)
        }
    }
}
