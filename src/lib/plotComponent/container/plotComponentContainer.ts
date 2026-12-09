import {
    ComponentContainer,
    type CanvasTouchAction,
    type ContainerConfiguration,
    type ContainerContext,
} from '@/core/componentContainer'
import type { ObserverErrorHandler } from '@/core/observer'
import {
    PAN_Y_CANVAS_TOUCH_ACTION,
    resolveViewportTouchAction,
} from '@/core/types/canvasTouchAction'
import {
    ChangeViewPortCommand,
    ChangeViewPortCommandEventLabel,
} from '@/plotComponent/application/commands/changeViewPortCommand'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { DataManagerWorker } from '@/plotComponent/domain/dataManager/dataManagerWorker'
import { ComponentLayerLogicApi } from '@/plotComponent/domain/plotComponentLayerApi'
import { PlotState } from '@/plotComponent/domain/plotState'
import { UpdateChannelsStateObserver } from '@/plotComponent/domain/updateChannelsStateObserver'

export class PlotComponentContainer extends ComponentContainer<ComponentLayerLogicApi> {
    constructor(
        private readonly signalsSourceGroup: SignalSourceManager,
        private readonly workerCallback: () => Worker,
        private readonly onObserverError: ObserverErrorHandler = (error) =>
            console.error('Plot observer failed', error),
    ) {
        super()
    }

    applyViewportTouchAction(isScaled: boolean): void {
        if (!this.isReady) {
            return
        }

        this.setCanvasTouchAction(resolveViewportTouchAction(isScaled))
    }

    protected get canvasTouchAction(): CanvasTouchAction {
        return PAN_Y_CANVAS_TOUCH_ACTION
    }

    protected createComponentApi(): ComponentLayerLogicApi {
        const labels = this.signalsSourceGroup.allSignalsBuildData.map(
            (signal) => signal.label,
        )
        return new ComponentLayerLogicApi(labels, this.eventMediator)
    }

    protected configure({
        componentApi,
        renderManager,
    }: ContainerContext<ComponentLayerLogicApi>): ContainerConfiguration {
        const dataManagerWorker = new DataManagerWorker(
            this.workerCallback,
            this.signalsSourceGroup,
        )

        try {
            const plotState = new PlotState(dataManagerWorker)

            this.eventMediator.addHandler<ChangeViewPortCommand>(
                ChangeViewPortCommandEventLabel,
                async (command) => await plotState.changeViewPort(command.viewPort),
            )

            return {
                observers: [
                    new UpdateChannelsStateObserver(
                        plotState,
                        renderManager,
                        componentApi,
                        this.onObserverError,
                    ),
                ],
                dispose: () => plotState.dispose(),
            }
        } catch (error) {
            dataManagerWorker.dispose()
            throw error
        }
    }
}
