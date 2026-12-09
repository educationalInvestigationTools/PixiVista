import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal";
import {
    cloneViewPort,
    type ViewPort,
} from "@/plotComponent/application/types/viewPort";
import {
    DataManagerTerminatedError,
    type DataManager,
} from "@/plotComponent/domain/dataManager/dataManager";
import { createInitialViewPort } from "@/plotComponent/domain/initialViewPort";

export class PlotState {
    private viewPort: ViewPort
    private dataManager: DataManager
    private disposed = false

    get ViewPort() {
        return this.viewPort
    }

    constructor(dataManager: DataManager) {
        this.viewPort = createInitialViewPort()
        this.dataManager = dataManager
    }

    async changeViewPort(viewPort: ViewPort): Promise<void> {
        this.viewPort = cloneViewPort(viewPort)
    }

    dispose(): void {
        if (this.disposed) {
            return
        }

        this.disposed = true
        this.dataManager.dispose()
    }

    async fetchData(
        labels: string[],
        viewPort: ViewPort,
        expectedWidth: number,
    ): Promise<OneDimNormalizedSignal[]> {
        if (this.disposed) {
            return []
        }

        try {
            return await this.dataManager.fetchData(labels, viewPort, expectedWidth)
        } catch (error) {
            if (error instanceof DataManagerTerminatedError) {
                return []
            }
            throw error
        }
    }
}
