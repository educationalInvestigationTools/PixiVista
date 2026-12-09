import { Observer, type ObserverErrorHandler } from '@/core/observer'
import type { RenderManager } from '@/core/rendering/renderManager'
import type { OneDimNormalizedSignal } from '@/plotComponent/application/types/oneDimNormalizedSignal'
import type { ComponentLayerLogicApi } from '@/plotComponent/domain/plotComponentLayerApi'
import type { PlotState } from '@/plotComponent/domain/plotState'
import { RenderDependencies } from '@/plotComponent/domain/renderDependencies'

export class UpdateChannelsStateObserver extends Observer<RenderDependencies> {
    private readonly plotState: PlotState
    private readonly componentApi: ComponentLayerLogicApi

    constructor(
        plotState: PlotState,
        renderManager: RenderManager,
        componentApi: ComponentLayerLogicApi,
        onError: ObserverErrorHandler,
    ) {
        super({
            areEqual: RenderDependencies.equal,
            clone: RenderDependencies.clone,
            currentValue: () =>
                new RenderDependencies(
                    plotState.ViewPort,
                    componentApi.VisibleChannels,
                    renderManager.expectedWidth,
                ),
            onError,
        })
        this.plotState = plotState
        this.componentApi = componentApi
    }

    async update(currentObserved: RenderDependencies): Promise<void> {
        await this.updateChannelsState(currentObserved)
    }

    async updateChannelsState(dataToRender: RenderDependencies): Promise<void> {
        const viewPort = dataToRender.viewPort
        const activeChannels = dataToRender.visibleChannels
        const expectedWidth = dataToRender.expectedWidth
        const updatedData: OneDimNormalizedSignal[] = await this.plotState.fetchData(
            activeChannels,
            viewPort,
            expectedWidth,
        )
        if (!this.isActive) {
            return
        }
        await this.componentApi.updateSignalData(updatedData)
    }
}
