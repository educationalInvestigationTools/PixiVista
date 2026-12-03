import assert from 'node:assert/strict'
import { afterEach, describe, it, vi } from 'vitest'
import { TIME_FORMAT_KIND, TIME_UNIT, type TimeFormat } from '@/utils/timeFormatters'
import {
    COMMIT_STATUS,
    useTimeEditing,
    type UseTimeEditingOptions,
} from '../editableTimeReadout/useTimeEditing'

const parseOverrides = vi.hoisted(() => ({
    numberError: null as Error | null,
}))

vi.mock('@/utils/timeFormatters', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/utils/timeFormatters')>()
    return {
        ...actual,
        parseNumberValue: (text: string, unit: Parameters<typeof actual.parseNumberValue>[1]) => {
            if (parseOverrides.numberError !== null) throw parseOverrides.numberError
            return actual.parseNumberValue(text, unit)
        },
    }
})

const NUMBER_SECONDS_FORMAT: TimeFormat = {
    kind: TIME_FORMAT_KIND.number,
    unit: TIME_UNIT.seconds,
}
const NUMBER_MINUTES_FORMAT: TimeFormat = {
    kind: TIME_FORMAT_KIND.number,
    unit: TIME_UNIT.minutes,
}
const CLOCK_SECONDS_FORMAT: TimeFormat = {
    kind: TIME_FORMAT_KIND.clock,
    upTo: TIME_UNIT.seconds,
}

type EditingFixture = {
    readonly editing: ReturnType<typeof useTimeEditing>
    setFormat: (format: TimeFormat) => void
    setValueSeconds: (seconds: number) => void
}

function createFixture(
    initialFormat: TimeFormat = NUMBER_SECONDS_FORMAT,
    initialValueSeconds = 90,
): EditingFixture {
    let format = initialFormat
    let valueSeconds = initialValueSeconds
    const options: UseTimeEditingOptions = {
        getFormat: () => format,
        getValueSeconds: () => valueSeconds,
    }
    const editing = useTimeEditing(options)

    return {
        editing,
        setFormat: (next) => {
            format = next
        },
        setValueSeconds: (next) => {
            valueSeconds = next
        },
    }
}

afterEach(() => {
    parseOverrides.numberError = null
})

describe('beginning an edit', () => {
    it('creates a number draft from the current format and value', () => {
        const { editing } = createFixture()

        editing.beginEdit()

        assert.equal(editing.isEditing.value, true)
        assert.equal(editing.numberUnit.value, TIME_UNIT.seconds)
        assert.equal(editing.numberText.value, '90')
        assert.deepEqual(editing.clockUnits.value, [])
        assert.deepEqual(editing.clockTexts.value, [])
    })

    it('creates a clock draft with the current precision', () => {
        const { editing } = createFixture(CLOCK_SECONDS_FORMAT, 3723)

        editing.beginEdit()

        assert.equal(editing.numberUnit.value, null)
        assert.deepEqual(editing.clockUnits.value, [
            TIME_UNIT.hours,
            TIME_UNIT.minutes,
            TIME_UNIT.seconds,
        ])
        assert.deepEqual(editing.clockTexts.value, ['1', '02', '03'])
    })

    it('ignores a second begin while editing', () => {
        const { editing } = createFixture()

        editing.beginEdit()
        editing.updateNumberText('2')
        editing.beginEdit()

        assert.equal(editing.numberText.value, '2')
    })

    it('captures the format when the edit starts', () => {
        const { editing, setFormat } = createFixture()

        editing.beginEdit()
        setFormat(NUMBER_MINUTES_FORMAT)
        editing.updateNumberText('2')

        assert.deepEqual(editing.commitEdit(), {
            status: COMMIT_STATUS.changed,
            seconds: 2,
        })
    })
})

describe('updating drafts', () => {
    it('updates number text', () => {
        const { editing } = createFixture()
        editing.beginEdit()

        editing.updateNumberText('2.5')

        assert.equal(editing.numberText.value, '2.5')
    })

    it('updates one clock segment', () => {
        const { editing } = createFixture(CLOCK_SECONDS_FORMAT, 3723)
        editing.beginEdit()

        editing.updateClockText(1, '05')

        assert.deepEqual(editing.clockTexts.value, ['1', '05', '03'])
    })

    it('steps a number draft', () => {
        const { editing } = createFixture()
        editing.beginEdit()

        editing.stepNumber(1)
        assert.equal(editing.numberText.value, '91')

        editing.stepNumber(-2)
        assert.equal(editing.numberText.value, '89')
    })

    it('steps a clock segment and normalizes the result', () => {
        const { editing } = createFixture(CLOCK_SECONDS_FORMAT, 3600 + 2 * 60 + 59)
        editing.beginEdit()

        editing.stepClock(2, 1)

        assert.deepEqual(editing.clockTexts.value, ['1', '03', '00'])
    })

    it('keeps invalid transient text after a step', () => {
        const { editing } = createFixture()
        editing.beginEdit()
        editing.updateNumberText('abc')

        editing.stepNumber(1)

        assert.equal(editing.numberText.value, 'abc')
        assert.equal(editing.isEditing.value, true)
    })

    it('rejects updates that do not match the current draft kind', () => {
        const { editing } = createFixture()
        editing.beginEdit()

        assert.throws(() => editing.updateClockText(0, '1'), /Expected a clock draft/)
        assert.throws(() => editing.stepClock(0, 1), /Expected a clock draft/)
    })
})

describe('committing an edit', () => {
    it('returns idle when no edit is open', () => {
        const { editing } = createFixture()

        assert.deepEqual(editing.commitEdit(), { status: COMMIT_STATUS.idle })
    })

    it('returns unchanged and closes an untouched number draft', () => {
        const { editing } = createFixture()
        editing.beginEdit()

        assert.deepEqual(editing.commitEdit(), { status: COMMIT_STATUS.unchanged })
        assert.equal(editing.isEditing.value, false)
    })

    it('returns unchanged when the parsed value equals the current value', () => {
        const { editing } = createFixture(NUMBER_MINUTES_FORMAT, 90)
        editing.beginEdit()
        editing.updateNumberText('1.50')

        assert.deepEqual(editing.commitEdit(), { status: COMMIT_STATUS.unchanged })
        assert.equal(editing.isEditing.value, false)
    })

    it('returns the converted seconds for a changed number draft', () => {
        const { editing } = createFixture(NUMBER_MINUTES_FORMAT, 90)
        editing.beginEdit()
        editing.updateNumberText('2.5')

        assert.deepEqual(editing.commitEdit(), {
            status: COMMIT_STATUS.changed,
            seconds: 150,
        })
        assert.equal(editing.isEditing.value, false)
    })

    it('returns the converted seconds for a changed clock draft', () => {
        const { editing } = createFixture(CLOCK_SECONDS_FORMAT, 3723)
        editing.beginEdit()
        editing.updateClockText(1, '05')

        assert.deepEqual(editing.commitEdit(), {
            status: COMMIT_STATUS.changed,
            seconds: 3903,
        })
        assert.equal(editing.isEditing.value, false)
    })

    it('returns an input message for an invalid draft', () => {
        const { editing } = createFixture(NUMBER_MINUTES_FORMAT, 90)
        editing.beginEdit()
        editing.updateNumberText('abc')

        assert.deepEqual(editing.commitEdit(), {
            status: COMMIT_STATUS.invalid,
            message: `Enter a number in ${TIME_UNIT.minutes} without the unit, for example "1.5".`,
        })
        assert.equal(editing.isEditing.value, false)
    })

    it('rethrows unexpected parsing failures and keeps the edit open', () => {
        const unexpected = new Error('Unexpected number parse failure')
        parseOverrides.numberError = unexpected
        const { editing } = createFixture()
        editing.beginEdit()
        editing.updateNumberText('2')

        assert.throws(
            () => editing.commitEdit(),
            (error) => error === unexpected,
        )
        assert.equal(editing.isEditing.value, true)
    })
})

describe('cancelling an edit', () => {
    it('closes the draft without producing a commit result', () => {
        const { editing } = createFixture()
        editing.beginEdit()
        editing.updateNumberText('2')

        editing.cancelEdit()

        assert.equal(editing.isEditing.value, false)
        assert.deepEqual(editing.commitEdit(), { status: COMMIT_STATUS.idle })
    })
})
