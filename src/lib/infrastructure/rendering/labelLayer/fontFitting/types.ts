import type { SizeData } from '@/core/types/sizeData'
import type { TextAlignments } from '@/infrastructure/rendering/labelLayer/types/types'

export interface FontSizeMeasurementPort {
    measure(text: string, fontSize: number, alignment: TextAlignments): SizeData
}

export type FontSizeSlot = {
    text: string
    alignment: TextAlignments
    box: SizeData
    minFontSize: number
    maxFontSize: number
}

export type SharedFontSizeResult = {
    fontSize: number | undefined
    renderable: boolean[]
}
