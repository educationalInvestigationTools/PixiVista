import { ComponentContainer } from '@/core/componentContainer'
import { LabelsGridApi } from '@/debugComponents/labelsLayer/domain/labelsGridApi'
import type { GridDescription } from '@/debugComponents/labelsLayer/domain/types/gridDescription'
import { LabelsGridLayer } from '@/debugComponents/labelsLayer/infrastructure/rendering/labelsGridLayer'

export class LabelsContainer extends ComponentContainer<LabelsGridApi> {
    protected createComponentApi(): LabelsGridApi {
        const gridDescription: GridDescription = {
            columnsPerRow: [6, 4, 10, 10, 2, 3, 5, 10, 7, 8, 5, 4, 1, 2],
        }
        const component = new LabelsGridLayer(gridDescription)
        return new LabelsGridApi(component, this.eventMediator)
    }
}
