import type { SizeData } from '@/core/types/sizeData'
import type {
    FontSizeMeasurementPort,
    FontSizeSlot,
    SharedFontSizeResult,
} from '@/infrastructure/rendering/labelLayer/fontFitting/types'

type FontSizeMeasurementCacheEntry = {
    text: string
    alignment: FontSizeSlot['alignment']
    referenceFontSize: number
    width: number
    height: number
}

export class SharedFontSizeResolver {
    private readonly measurementPort: FontSizeMeasurementPort
    private measurementCache: FontSizeMeasurementCacheEntry[] = []

    constructor(measurementPort: FontSizeMeasurementPort) {
        this.measurementPort = measurementPort
    }

    resolve(slots: FontSizeSlot[]): SharedFontSizeResult {
        slots.forEach((slot, index) => this.validateSlot(slot, index))
        this.measurementCache.length = slots.length

        const referenceFontSize = this.resolveReferenceFontSize(slots)
        const renderable = slots.map(() => false)
        if (referenceFontSize === undefined) {
            return { fontSize: undefined, renderable }
        }

        let minimumCapacity = Number.POSITIVE_INFINITY
        let renderableCount = 0
        slots.forEach((slot, index) => {
            if (slot.text.length === 0) {
                return
            }
            const measured = this.measureSlot(index, slot, referenceFontSize)
            const capacity = this.resolveCapacity(slot, measured, referenceFontSize)
            if (capacity < slot.minFontSize) {
                return
            }
            renderable[index] = true
            renderableCount += 1
            minimumCapacity = Math.min(minimumCapacity, capacity)
        })

        return {
            fontSize: renderableCount === 0 ? undefined : Math.floor(minimumCapacity),
            renderable,
        }
    }

    private validateSlot(slot: FontSizeSlot, index: number): void {
        if (!Number.isFinite(slot.minFontSize) || slot.minFontSize <= 0) {
            throw new Error(
                `Font size slot ${index} requires a finite minFontSize greater than 0, received ${slot.minFontSize}`,
            )
        }
        if (!Number.isFinite(slot.maxFontSize) || slot.maxFontSize < slot.minFontSize) {
            throw new Error(
                `Font size slot ${index} requires a finite maxFontSize greater than or equal to minFontSize, received ${slot.maxFontSize}`,
            )
        }
        if (!Number.isFinite(slot.box.width) || slot.box.width < 0) {
            throw new Error(
                `Font size slot ${index} requires a finite box.width greater than or equal to 0, received ${slot.box.width}`,
            )
        }
        if (!Number.isFinite(slot.box.height) || slot.box.height < 0) {
            throw new Error(
                `Font size slot ${index} requires a finite box.height greater than or equal to 0, received ${slot.box.height}`,
            )
        }
    }

    private resolveReferenceFontSize(slots: FontSizeSlot[]): number | undefined {
        let referenceFontSize: number | undefined
        for (const slot of slots) {
            if (slot.text.length === 0) {
                continue
            }
            referenceFontSize =
                referenceFontSize === undefined
                    ? slot.maxFontSize
                    : Math.max(referenceFontSize, slot.maxFontSize)
        }
        return referenceFontSize
    }

    private measureSlot(
        index: number,
        slot: FontSizeSlot,
        referenceFontSize: number,
    ): SizeData {
        const cached = this.measurementCache[index]
        if (
            cached !== undefined &&
            cached.text === slot.text &&
            cached.alignment === slot.alignment &&
            cached.referenceFontSize === referenceFontSize
        ) {
            return { width: cached.width, height: cached.height }
        }

        const measured = this.measurementPort.measure(
            slot.text,
            referenceFontSize,
            slot.alignment,
        )
        this.validateMeasurement(measured, index)
        this.measurementCache[index] = {
            text: slot.text,
            alignment: slot.alignment,
            referenceFontSize,
            width: measured.width,
            height: measured.height,
        }
        return measured
    }

    private validateMeasurement(measured: SizeData, index: number): void {
        if (!Number.isFinite(measured.width) || measured.width < 0) {
            throw new Error(
                `Font size slot ${index} measurement requires a finite width greater than or equal to 0, received ${measured.width}`,
            )
        }
        if (!Number.isFinite(measured.height) || measured.height < 0) {
            throw new Error(
                `Font size slot ${index} measurement requires a finite height greater than or equal to 0, received ${measured.height}`,
            )
        }
    }

    private resolveCapacity(
        slot: FontSizeSlot,
        measured: SizeData,
        referenceFontSize: number,
    ): number {
        const widthCapacity =
            measured.width === 0
                ? Number.POSITIVE_INFINITY
                : (slot.box.width * referenceFontSize) / measured.width
        const heightCapacity =
            measured.height === 0
                ? Number.POSITIVE_INFINITY
                : (slot.box.height * referenceFontSize) / measured.height
        return Math.min(widthCapacity, heightCapacity, slot.maxFontSize)
    }
}
