import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal";
import type { ViewPort } from "@/plotComponent/application/types/viewPort";

export class DataManagerTerminatedError extends Error {
    constructor() {
        super('DataManager has been terminated')
    }
}

export class DataManagerWorkerError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options)
        this.name = 'DataManagerWorkerError'
    }
}

export class UnknownSignalLabelError extends Error {
    constructor(readonly label: string) {
        super(`Unknown signal label: ${label}`)
        this.name = 'UnknownSignalLabelError'
    }
}

export abstract class DataManager {
    abstract fetchData(
        labels: string[],
        viewPort: ViewPort,
        expectedWidth: number,
    ): Promise<OneDimNormalizedSignal[]>

    abstract dispose(): void
}
