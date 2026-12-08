import { DestroyCommand } from '@/application/commands/destroyCommand'
import { RenderManager } from '@/core/rendering/renderManager'
import {
    ChangeViewPortCommand,
    ChangeViewPortCommandEventLabel,
} from '@/plotComponent/application/commands/changeViewPortCommand'
import type { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { DataManagerWorker } from '@/plotComponent/domain/dataManager/dataManagerWorker'
import { ComponentLayerLogicApi } from '@/plotComponent/domain/plotComponentLayerApi'
import { PlotState } from '@/plotComponent/domain/plotState'
import { UpdateChannelsStateObserver } from '@/plotComponent/domain/updateChannelsStateObserver'
import { EventMediator } from '@/utils/eventMediator'

type PlotComponentContainerLifecycle = 'idle' | 'initializing' | 'initialized' | 'destroyed'

export class PlotComponentContainer {
    private updateChannelsStateObserver?: UpdateChannelsStateObserver
    private lifecycle: PlotComponentContainerLifecycle = 'idle'
    readonly eventMediator: EventMediator

    constructor() {
        this.eventMediator = new EventMediator()
    }

    private get isDestroyed(): boolean {
        return this.lifecycle === 'destroyed'
    }

    async init(
        htmlElement: HTMLElement,
        signalsSourceGroup: SignalSourceManager,
        workerCallback: () => Worker,
    ) {
        if (this.lifecycle !== 'idle') {
            throw new Error(
                `PlotComponentContainer.init() requires an idle container, current state: ${this.lifecycle}`,
            )
        }
        this.lifecycle = 'initializing'

        try {
            const renderer = new RenderManager(htmlElement, this.eventMediator)
            const labels = signalsSourceGroup.allSignalsBuildData.map((x) => x.label)
            const componentLayerApi = new ComponentLayerLogicApi(labels, this.eventMediator)
            const dataManagerWorker = new DataManagerWorker(workerCallback, signalsSourceGroup)
            const plotState = new PlotState(dataManagerWorker)
            this.eventMediator.addHandler<ChangeViewPortCommand>(
                ChangeViewPortCommandEventLabel,
                async (command) => await plotState.changeViewPort(command.viewPort),
            )
            await renderer.init(componentLayerApi.Component)
            if (this.isDestroyed) {
                return
            }

            const target = htmlElement.querySelector('canvas')
            target!.style.touchAction = 'pan-y'

            this.updateChannelsStateObserver = new UpdateChannelsStateObserver(
                plotState,
                renderer,
                componentLayerApi,
            )
            await this.updateChannelsStateObserver.init()
            if (this.isDestroyed) {
                await this.updateChannelsStateObserver.destroy()
                this.updateChannelsStateObserver = undefined
                return
            }
            this.lifecycle = 'initialized'
        } catch (error) {
            await this.destroy()
            throw error
        }
    }

    async destroy() {
        if (this.isDestroyed) {
            return
        }
        this.lifecycle = 'destroyed'
        try {
            await this.updateChannelsStateObserver?.destroy()
        } finally {
            this.updateChannelsStateObserver = undefined
            try {
                await this.eventMediator.publish(new DestroyCommand())
            } finally {
                this.eventMediator.removeAllHandlers()
            }
        }
    }
}
