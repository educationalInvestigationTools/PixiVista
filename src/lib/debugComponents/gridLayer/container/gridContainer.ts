import { ComponentContainer } from '@/core/componentContainer'
import { GridLayerApi } from '@/debugComponents/gridLayer/domain/gridLayerApi'
import { generateRandomString } from '@/debugComponents/labelsLayer/utils/utils'
import { GridLayer } from '@/infrastructure/rendering/gridLayer/gridLayer'

export class GridContainer extends ComponentContainer<GridLayerApi> {
    protected createComponentApi(): GridLayerApi {
        const component = new GridLayer()
        component.addLabelSide('left', () => generateRandomString(2, 5))
        component.addLabelSide('down', () => generateRandomString(2, 5))
        component.addLabelSide('up', () => generateRandomString(2, 5))
        return new GridLayerApi(component, this.eventMediator)
    }
}
