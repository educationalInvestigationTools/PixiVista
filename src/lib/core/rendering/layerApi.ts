import type { EventMediator } from '@/utils/eventMediator'
import type { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { RenderLayer } from '@/core/rendering/renderLayer'

export abstract class RenderLayerDomainApi<T extends RenderLayer<LayoutDesign>> {
    protected readonly component: T
    protected readonly eventMediator: EventMediator
    protected constructor(component: T, eventMediator: EventMediator) {
        this.component = component
        this.eventMediator = eventMediator
    }
    start(): void {
        this.registerEvents()
    }
    abstract registerEvents(): void

    get Component() {
        return this.component
    }
}
