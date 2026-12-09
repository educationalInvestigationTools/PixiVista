import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal"

export type WorkerErrorData = {
    name: string
    message: string
}

export type ReceivedRequest = {
    type: 'ReceivedRequest'
    requestId: string
    signalsData: OneDimNormalizedSignal[]
}

export type ErrorResponse = {
    type: 'ErrorResponse'
    requestId: string | null
    error: WorkerErrorData
}

export type FetchDataRequest = {
    type : 'FetchDataRequest'
    requestId: string
    labels: string[]
    viewPort: {
        startSeconds: number,
        lengthSeconds: number,
    }
    expectedWidth: number
}

export type InitRequest = {
    type: 'Init'
    data: string
}

export type WorkerRequest = ReceivedRequest | ErrorResponse | FetchDataRequest | InitRequest
