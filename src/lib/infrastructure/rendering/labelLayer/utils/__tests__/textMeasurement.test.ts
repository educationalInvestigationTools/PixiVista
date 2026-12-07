// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SizeData } from '@/core/types/sizeData'
import type { TextAlignments } from '@/infrastructure/rendering/labelLayer/types/types'
import { CachedTextMeasurement } from '@/infrastructure/rendering/labelLayer/utils/textMeasurement'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'

class CountingMeasurement implements FontSizeMeasurementPort {
    callCount = 0
    readonly calls: { text: string; fontSize: number; alignment: TextAlignments }[] = []

    measure(text: string, fontSize: number, alignment: TextAlignments): SizeData {
        this.callCount += 1
        this.calls.push({ text, fontSize, alignment })
        return { width: text.length * fontSize, height: fontSize * 1.2 }
    }
}

describe('CachedTextMeasurement', () => {
    it('measures identical text, font size and alignment once', () => {
        const measurement = new CountingMeasurement()
        const cache = new CachedTextMeasurement(measurement)

        const first = cache.measure('12.34', 10, 'left')
        const second = cache.measure('12.34', 10, 'left')

        expect(second).toEqual(first)
        expect(measurement.callCount).toBe(1)
        expect(cache.cachedMeasurementCount).toBe(1)
    })

    it('re-measures when the text, font size or alignment changes', () => {
        const measurement = new CountingMeasurement()
        const cache = new CachedTextMeasurement(measurement)

        cache.measure('12.34', 10, 'left')
        cache.measure('12.34', 10, 'center')
        cache.measure('12.34', 12, 'left')
        cache.measure('56.78', 10, 'left')

        expect(measurement.callCount).toBe(4)
    })

    it('clears the cache once the limit is reached', () => {
        const measurement = new CountingMeasurement()
        const cache = new CachedTextMeasurement(measurement, 2)

        cache.measure('a', 10, 'left')
        cache.measure('b', 10, 'left')
        expect(cache.cachedMeasurementCount).toBe(2)

        cache.measure('c', 10, 'left')
        expect(measurement.callCount).toBe(3)
        expect(cache.cachedMeasurementCount).toBe(1)

        cache.measure('a', 10, 'left')
        expect(measurement.callCount).toBe(4)
    })

    it('re-measures after an explicit clear', () => {
        const measurement = new CountingMeasurement()
        const cache = new CachedTextMeasurement(measurement)

        cache.measure('12.34', 10, 'left')
        cache.clear()
        cache.measure('12.34', 10, 'left')

        expect(measurement.callCount).toBe(2)
    })

    it('rejects a non-positive cache limit', () => {
        const measurement = new CountingMeasurement()

        expect(() => new CachedTextMeasurement(measurement, 0)).toThrow(/limit/)
        expect(() => new CachedTextMeasurement(measurement, -1)).toThrow(/limit/)
        expect(() => new CachedTextMeasurement(measurement, 1.5)).toThrow(/limit/)
    })
})
