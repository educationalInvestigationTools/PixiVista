import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import type { SizeData } from '@/core/types/sizeData'
import type { TextAlignments } from '@/infrastructure/rendering/labelLayer/types/types'
import { SharedFontSizeResolver } from '../sharedFontSizeResolver'
import type { FontSizeMeasurementPort, FontSizeSlot, SharedFontSizeResult } from '../types'

const FONT_HEIGHT_RATIO = 1.2

class FakeFontSizeMeasurement implements FontSizeMeasurementPort {
    callCount = 0
    readonly measuredFontSizes: number[] = []
    readonly measuredTexts: string[] = []
    readonly measuredAlignments: TextAlignments[] = []

    measure(text: string, fontSize: number, alignment: TextAlignments): SizeData {
        this.callCount += 1
        this.measuredFontSizes.push(fontSize)
        this.measuredTexts.push(text)
        this.measuredAlignments.push(alignment)
        return {
            width: text.length * fontSize,
            height: FONT_HEIGHT_RATIO * fontSize,
        }
    }
}

class FixedFontSizeMeasurement implements FontSizeMeasurementPort {
    private readonly measured: SizeData

    constructor(measured: SizeData) {
        this.measured = measured
    }

    measure(): SizeData {
        return this.measured
    }
}

type SlotOptions = {
    text: string
    alignment: TextAlignments
    width: number
    height: number
    minFontSize: number
    maxFontSize: number
}

function createSlot(options: SlotOptions): FontSizeSlot {
    return {
        text: options.text,
        alignment: options.alignment,
        box: { width: options.width, height: options.height },
        minFontSize: options.minFontSize,
        maxFontSize: options.maxFontSize,
    }
}

function textFits(text: string, box: SizeData, fontSize: number): boolean {
    return (
        text.length * fontSize <= box.width &&
        FONT_HEIGHT_RATIO * fontSize <= box.height
    )
}

function bruteForceResolve(slots: FontSizeSlot[]): SharedFontSizeResult {
    const renderable = slots.map(() => false)
    const fittedFontSizes: number[] = []
    slots.forEach((slot, index) => {
        if (slot.text.length === 0) {
            return
        }
        for (let fontSize = slot.maxFontSize; fontSize >= slot.minFontSize; fontSize -= 1) {
            if (textFits(slot.text, slot.box, fontSize)) {
                renderable[index] = true
                fittedFontSizes.push(fontSize)
                return
            }
        }
    })
    return {
        fontSize:
            fittedFontSizes.length === 0 ? undefined : Math.min(...fittedFontSizes),
        renderable,
    }
}

describe('SharedFontSizeResolver', () => {
    it('returns the largest fitting integer for one label', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)

        const result = resolver.resolve([
            createSlot({
                text: 'abc',
                alignment: 'left',
                width: 100,
                height: 100,
                minFontSize: 1,
                maxFontSize: 40,
            }),
        ])

        assert.equal(result.fontSize, 33)
        assert.deepEqual(result.renderable, [true])
        assert.deepEqual(measurement.measuredFontSizes, [40])
    })

    it('returns the minimum fitted size across a group', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())

        const result = resolver.resolve([
            createSlot({
                text: 'ab',
                alignment: 'left',
                width: 100,
                height: 100,
                minFontSize: 1,
                maxFontSize: 50,
            }),
            createSlot({
                text: 'abcdefghij',
                alignment: 'center',
                width: 200,
                height: 100,
                minFontSize: 1,
                maxFontSize: 50,
            }),
        ])

        assert.equal(result.fontSize, 20)
        assert.deepEqual(result.renderable, [true, true])
    })

    it('lets a short text in a narrow end slot bind the group', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())

        const result = resolver.resolve([
            createSlot({
                text: '1',
                alignment: 'left',
                width: 10,
                height: 100,
                minFontSize: 1,
                maxFontSize: 25,
            }),
            createSlot({
                text: '1234567890',
                alignment: 'right',
                width: 1000,
                height: 100,
                minFontSize: 1,
                maxFontSize: 25,
            }),
        ])

        assert.equal(result.fontSize, 10)
        assert.deepEqual(result.renderable, [true, true])
    })

    it('ignores empty texts and keeps their max size out of the reference size', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)

        const result = resolver.resolve([
            createSlot({
                text: '',
                alignment: 'left',
                width: 1000,
                height: 1000,
                minFontSize: 1,
                maxFontSize: 500,
            }),
            createSlot({
                text: 'ab',
                alignment: 'right',
                width: 100,
                height: 100,
                minFontSize: 1,
                maxFontSize: 20,
            }),
        ])

        assert.equal(result.fontSize, 20)
        assert.deepEqual(result.renderable, [false, true])
        assert.deepEqual(measurement.measuredFontSizes, [20])
        assert.deepEqual(measurement.measuredTexts, ['ab'])

        const emptyResult = resolver.resolve([
            createSlot({
                text: '',
                alignment: 'center',
                width: 0,
                height: 0,
                minFontSize: 1,
                maxFontSize: 25,
            }),
        ])

        assert.deepEqual(emptyResult, { fontSize: undefined, renderable: [false] })
        assert.equal(measurement.callCount, 1)
    })

    it('excludes slots that cannot fit at their minimum size', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())
        const tooSmall = createSlot({
            text: 'abcd',
            alignment: 'left',
            width: 10,
            height: 100,
            minFontSize: 5,
            maxFontSize: 20,
        })
        const fitting = createSlot({
            text: 'a',
            alignment: 'left',
            width: 100,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })

        const mixedResult = resolver.resolve([tooSmall, fitting])

        assert.equal(mixedResult.fontSize, 20)
        assert.deepEqual(mixedResult.renderable, [false, true])

        const blockedResult = resolver.resolve([
            tooSmall,
            createSlot({
                text: 'abcdefgh',
                alignment: 'left',
                width: 10,
                height: 100,
                minFontSize: 5,
                maxFontSize: 20,
            }),
        ])

        assert.deepEqual(blockedResult, {
            fontSize: undefined,
            renderable: [false, false],
        })
    })

    it('accepts zero box dimensions and marks those slots non-renderable', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())

        const result = resolver.resolve([
            createSlot({
                text: 'a',
                alignment: 'left',
                width: 0,
                height: 100,
                minFontSize: 1,
                maxFontSize: 20,
            }),
            createSlot({
                text: 'b',
                alignment: 'left',
                width: 100,
                height: 0,
                minFontSize: 1,
                maxFontSize: 20,
            }),
        ])

        assert.deepEqual(result, {
            fontSize: undefined,
            renderable: [false, false],
        })
    })

    it('treats a zero measured dimension as unlimited capacity', () => {
        const cases: { measured: SizeData; box: SizeData }[] = [
            { measured: { width: 0, height: 10 }, box: { width: 5, height: 100 } },
            { measured: { width: 10, height: 0 }, box: { width: 100, height: 5 } },
            { measured: { width: 0, height: 0 }, box: { width: 5, height: 5 } },
        ]

        for (const { measured, box } of cases) {
            const resolver = new SharedFontSizeResolver(new FixedFontSizeMeasurement(measured))
            const result = resolver.resolve([
                createSlot({
                    text: 'abc',
                    alignment: 'left',
                    width: box.width,
                    height: box.height,
                    minFontSize: 1,
                    maxFontSize: 20,
                }),
            ])

            assert.equal(result.fontSize, 20, JSON.stringify(measured))
            assert.deepEqual(result.renderable, [true], JSON.stringify(measured))
        }
    })

    it('throws on invalid port measurements', () => {
        const cases: { measured: SizeData; dimension: 'width' | 'height' }[] = [
            { measured: { width: Number.NaN, height: 10 }, dimension: 'width' },
            { measured: { width: -1, height: 10 }, dimension: 'width' },
            { measured: { width: Number.POSITIVE_INFINITY, height: 10 }, dimension: 'width' },
            { measured: { width: 10, height: Number.NaN }, dimension: 'height' },
            { measured: { width: 10, height: -1 }, dimension: 'height' },
            { measured: { width: 10, height: Number.POSITIVE_INFINITY }, dimension: 'height' },
        ]

        for (const { measured, dimension } of cases) {
            const resolver = new SharedFontSizeResolver(new FixedFontSizeMeasurement(measured))
            assert.throws(
                () =>
                    resolver.resolve([
                        createSlot({
                            text: 'a',
                            alignment: 'left',
                            width: 100,
                            height: 100,
                            minFontSize: 1,
                            maxFontSize: 20,
                        }),
                    ]),
                new RegExp(`slot 0 measurement requires a finite ${dimension}`),
                JSON.stringify(measured),
            )
        }
    })

    it('reuses measurements for identical slots and box-only changes', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)
        const first = createSlot({
            text: 'ab',
            alignment: 'left',
            width: 100,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })
        const second = createSlot({
            text: 'abcd',
            alignment: 'right',
            width: 200,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })

        const initialResult = resolver.resolve([first, second])
        assert.equal(initialResult.fontSize, 20)
        assert.equal(measurement.callCount, 2)

        resolver.resolve([first, second])
        assert.equal(measurement.callCount, 2)

        const resizedFirst = { ...first, box: { width: 20, height: 100 } }
        const resizedResult = resolver.resolve([resizedFirst, second])
        assert.equal(measurement.callCount, 2)
        assert.equal(resizedResult.fontSize, 10)

        const changedTextResult = resolver.resolve([resizedFirst, { ...second, text: 'abcde' }])
        assert.equal(measurement.callCount, 3)
        assert.equal(changedTextResult.fontSize, 10)
        assert.deepEqual(measurement.measuredTexts, ['ab', 'abcd', 'abcde'])
    })

    it('forwards alignments and re-measures only the slot whose alignment changes', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)
        const first = createSlot({
            text: 'ab',
            alignment: 'left',
            width: 100,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })
        const second = createSlot({
            text: 'abcd',
            alignment: 'right',
            width: 200,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })

        resolver.resolve([first, second])
        assert.deepEqual(measurement.measuredAlignments, ['left', 'right'])

        resolver.resolve([{ ...first, alignment: 'center' }, second])
        assert.equal(measurement.callCount, 3)
        assert.deepEqual(measurement.measuredTexts, ['ab', 'abcd', 'ab'])
        assert.deepEqual(measurement.measuredAlignments, ['left', 'right', 'center'])
    })

    it('uses the maximum maxFontSize among non-empty slots as the reference size', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)
        const lowerMax = createSlot({
            text: 'a',
            alignment: 'left',
            width: 1000,
            height: 1000,
            minFontSize: 1,
            maxFontSize: 20,
        })
        const higherMax = createSlot({
            text: 'b',
            alignment: 'right',
            width: 1000,
            height: 1000,
            minFontSize: 1,
            maxFontSize: 40,
        })

        const initialResult = resolver.resolve([lowerMax, higherMax])
        assert.equal(initialResult.fontSize, 20)
        assert.deepEqual(initialResult.renderable, [true, true])
        assert.deepEqual(measurement.measuredFontSizes, [40, 40])

        const reducedReferenceResult = resolver.resolve([
            lowerMax,
            { ...higherMax, maxFontSize: 30 },
        ])
        assert.equal(reducedReferenceResult.fontSize, 20)
        assert.deepEqual(measurement.measuredFontSizes, [40, 40, 30, 30])
    })

    it('trims cached measurements when the slot count shrinks', () => {
        const measurement = new FakeFontSizeMeasurement()
        const resolver = new SharedFontSizeResolver(measurement)
        const slots = ['a', 'b', 'c'].map((text) =>
            createSlot({
                text,
                alignment: 'left',
                width: 100,
                height: 100,
                minFontSize: 1,
                maxFontSize: 20,
            }),
        )

        resolver.resolve(slots)
        assert.equal(measurement.callCount, 3)

        resolver.resolve([slots[0]!])
        assert.equal(measurement.callCount, 3)

        resolver.resolve(slots)
        assert.equal(measurement.callCount, 5)
    })

    it('throws on invalid font size ranges and box dimensions', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())
        const valid = createSlot({
            text: 'a',
            alignment: 'left',
            width: 100,
            height: 100,
            minFontSize: 1,
            maxFontSize: 20,
        })

        assert.throws(
            () => resolver.resolve([{ ...valid, minFontSize: 0 }]),
            /minFontSize/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, minFontSize: Number.NaN }]),
            /minFontSize/,
        )
        assert.throws(
            () =>
                resolver.resolve([
                    { ...valid, minFontSize: 10, maxFontSize: 5 },
                ]),
            /maxFontSize/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, maxFontSize: Number.NaN }]),
            /maxFontSize/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, maxFontSize: Number.POSITIVE_INFINITY }]),
            /maxFontSize/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, box: { width: -1, height: 100 } }]),
            /box\.width/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, box: { width: Number.NaN, height: 100 } }]),
            /box\.width/,
        )
        assert.throws(
            () =>
                resolver.resolve([
                    { ...valid, box: { width: Number.POSITIVE_INFINITY, height: 100 } },
                ]),
            /box\.width/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, box: { width: 100, height: -1 } }]),
            /box\.height/,
        )
        assert.throws(
            () => resolver.resolve([{ ...valid, box: { width: 100, height: Number.NaN } }]),
            /box\.height/,
        )
        assert.throws(
            () =>
                resolver.resolve([
                    { ...valid, box: { width: 100, height: Number.POSITIVE_INFINITY } },
                ]),
            /box\.height/,
        )
    })

    it('matches a brute-force fitter over a deterministic matrix', () => {
        const resolver = new SharedFontSizeResolver(new FakeFontSizeMeasurement())
        const texts = ['', '1', '12', '12345', '1234567890']
        const boxes: SizeData[] = [
            { width: 0, height: 30 },
            { width: 10, height: 8 },
            { width: 40, height: 14 },
            { width: 120, height: 41 },
            { width: 400, height: 101 },
        ]
        const minFontSizes = [1, 3]
        const maxFontSizes = [4, 9, 16, 25]
        const slotPool: FontSizeSlot[] = []
        for (const text of texts) {
            for (const box of boxes) {
                for (const maxFontSize of maxFontSizes) {
                    for (const minFontSize of minFontSizes) {
                        if (maxFontSize < minFontSize) {
                            continue
                        }
                        slotPool.push(
                            createSlot({
                                text,
                                alignment: 'left',
                                width: box.width,
                                height: box.height,
                                minFontSize,
                                maxFontSize,
                            }),
                        )
                    }
                }
            }
        }

        const groups: FontSizeSlot[][] = []
        for (let index = 0; index < slotPool.length; index += 1) {
            groups.push([slotPool[index]!])
            groups.push([
                slotPool[index]!,
                slotPool[(index + 1) % slotPool.length]!,
            ])
            groups.push([
                slotPool[index]!,
                slotPool[(index + 3) % slotPool.length]!,
                slotPool[(index + 7) % slotPool.length]!,
            ])
        }
        groups.push([
            createSlot({
                text: '',
                alignment: 'left',
                width: 100,
                height: 100,
                minFontSize: 1,
                maxFontSize: 100,
            }),
            createSlot({
                text: '',
                alignment: 'right',
                width: 50,
                height: 50,
                minFontSize: 2,
                maxFontSize: 80,
            }),
        ])

        for (const slots of groups) {
            assert.deepEqual(
                resolver.resolve(slots),
                bruteForceResolve(slots),
                JSON.stringify(slots),
            )
        }
    })
})
