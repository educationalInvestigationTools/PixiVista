import type { SignalSourceManager } from "@/plotComponent/application/interfaces/signalSource"
import { DataManagerNaive } from "@/plotComponent/domain/dataManager/dataManagerNaive"
import { DataManagerWorkerError } from "@/plotComponent/domain/dataManager/dataManager"
import type {
    ErrorResponse,
    ReceivedRequest,
    WorkerErrorData,
    WorkerRequest,
} from "@/plotComponent/domain/dataManager/requests"

function serializeError(error: unknown): WorkerErrorData {
    if (error instanceof Error) {
        return { name: error.name, message: error.message }
    }
    return { name: 'Error', message: String(error) }
}

function postError(requestId: string | null, error: unknown) {
    const response: ErrorResponse = {
        type: 'ErrorResponse',
        requestId,
        error: serializeError(error),
    }
    self.postMessage(response)
}

export function buildWorkerRunTime(signalManager: SignalSourceManager) {
    let dataManager: DataManagerNaive | null = null
    const manager = signalManager
    self.onmessage = async (event: MessageEvent) => {
        const data: WorkerRequest = event.data
        try {
            if (data.type === 'Init') {
                const signalsSourceBuildData = data.data
                manager.deSerialize(signalsSourceBuildData)
                dataManager = new DataManagerNaive(manager)
                return
            }

            if (data.type === 'FetchDataRequest') {
                if (dataManager === null) {
                    throw new DataManagerWorkerError(
                        'Data worker received a fetch before initialization',
                    )
                }

                const { requestId, labels, viewPort, expectedWidth } = data
                const signalsData = await dataManager.fetchData(
                    labels,
                    {
                        startSeconds: viewPort.startSeconds,
                        lengthSeconds: viewPort.lengthSeconds,
                    },
                    expectedWidth,
                )

                const response: ReceivedRequest = {
                    type: 'ReceivedRequest',
                    requestId,
                    signalsData,
                }
                self.postMessage(response)
                return
            }

            throw new DataManagerWorkerError(
                `Data worker received unsupported message type "${data.type}"`,
            )
        } catch (error) {
            const requestId = data.type === 'FetchDataRequest' ? data.requestId : null
            postError(requestId, error)
        }
    }
}
