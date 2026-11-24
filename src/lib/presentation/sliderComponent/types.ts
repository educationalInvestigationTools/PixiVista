import type { TimeFormat } from '@/utils/timeFormatters'

export type SliderViewPort = {
    currentPositionSeconds: number,
    lengthSeconds: number,
}

export type SliderReadoutKey = 'start' | 'end' | 'length' | 'position'

export type SliderFormats = Record<SliderReadoutKey, TimeFormat>
