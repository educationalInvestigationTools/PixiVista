import { ComponentContainer } from '@/core/componentContainer'
import { LineLabelsApi } from '@/debugComponents/lineLabelsLayer/domain/lineLabelsApi'
import { LineLabelsLayer } from '@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayer'
import type { LineLayerDescription } from '@/infrastructure/rendering/lineLabelsLayer/types/lineLayerDescription'

export class LineLabelsContainer extends ComponentContainer<LineLabelsApi> {
    protected createComponentApi(): LineLabelsApi {
        const description: LineLayerDescription = {
            positionsNormalized: [0, 0.3, 0.6, 1],
            orientation: 'vertical',
            alignmentCallback: () => 'center',
        }
        const component = new LineLabelsLayer(description)
        return new LineLabelsApi(component, this.eventMediator)
    }
}
