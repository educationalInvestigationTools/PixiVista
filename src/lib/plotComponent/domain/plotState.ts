import type { OneDimNormalizedSignal } from "@/plotComponent/application/types/oneDimNormalizedSignal";
import { ViewPort } from "@/plotComponent/application/types/viewPort";
import type { DataManager } from "@/plotComponent/domain/dataManager/dataManager";

export class PlotState {
    private viewPort: ViewPort
    private dataManager: DataManager
    private disposed = false

    get ViewPort() {
        return this.viewPort
    }

    constructor(dataManager: DataManager) {
        this.viewPort = new ViewPort(0, 10)
        this.dataManager = dataManager
    }

    async changeViewPort(viewPort: ViewPort): Promise<void> {
        this.viewPort = viewPort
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
            if (this.disposed) {
                return []
            }
            throw error
        }
    }
}
