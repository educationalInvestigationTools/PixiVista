import assert from 'node:assert/strict'
import { afterEach, describe, it, vi } from 'vitest'
import {
    InvalidTimeInputError,
    TIME_FORMAT_KIND,
    TIME_UNIT,
    TIME_UNITS,
    type TimeFormat,
} from '@/utils/timeFormatters'
import {
    buildDraftErrorMessage,
    clockTextsFromSeconds,
    clockUnitsUpTo,
    createEditDraft,
    isDraftUnchanged,
    parseDraft,
    setClockText,
    setNumberText,
    stepClockDraft,
    stepNumberDraft,
    type ClockEditDraft,
    type NumberEditDraft,
} from '../editableTimeReadout/timeEditDraft'

const parseOverrides = vi.hoisted(() => ({
    numberError: null as Error | null,
    clockError: null as Error | null,
}))

vi.mock('@/utils/timeFormatters', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/utils/timeFormatters')>()
    return {
        ...actual,
        parseNumberValue: (text: string, unit: Parameters<typeof actual.parseNumberValue>[1]) => {
            if (parseOverrides.numberError !== null) throw parseOverrides.numberError
            return actual.parseNumberValue(text, unit)
        },
        parseClockSegments: (
            texts: readonly string[],
            upTo: Parameters<typeof actual.parseClockSegments>[1],
        ) => {
            if (parseOverrides.clockError !== null) throw parseOverrides.clockError
            return actual.parseClockSegments(texts, upTo)
        },
    }
})

const NUMBER_FORMAT: TimeFormat = { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.seconds }
const NUMBER_MINUTES_FORMAT: TimeFormat = {
    kind: TIME_FORMAT_KIND.number,
    unit: TIME_UNIT.minutes,
}
const CLOCK_FORMAT: TimeFormat = { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.seconds }

afterEach(() => {
    parseOverrides.numberError = null
    parseOverrides.clockError = null
})

function numberDraft(): NumberEditDraft {
    return createEditDraft(NUMBER_FORMAT, 90) as NumberEditDraft
}

function clockDraft(seconds = 3723): ClockEditDraft {
    return createEditDraft(CLOCK_FORMAT, seconds) as ClockEditDraft
}

describe('clock draft helpers', () => {
    it('returns the units up to the requested precision', () => {
        assert.deepEqual(clockUnitsUpTo(TIME_UNIT.hours), [TIME_UNIT.hours])
        assert.deepEqual(clockUnitsUpTo(TIME_UNIT.minutes), [TIME_UNIT.hours, TIME_UNIT.minutes])
        assert.deepEqual(clockUnitsUpTo(TIME_UNIT.seconds), [
            TIME_UNIT.hours,
            TIME_UNIT.minutes,
            TIME_UNIT.seconds,
        ])
        assert.deepEqual(clockUnitsUpTo(TIME_UNIT.milliseconds), TIME_UNITS)
    })

    it('formats and pads only the requested segments', () => {
        assert.deepEqual(
            clockTextsFromSeconds(3723.456, [
                TIME_UNIT.hours,
                TIME_UNIT.minutes,
                TIME_UNIT.seconds,
                TIME_UNIT.milliseconds,
            ]),
            ['1', '02', '03', '456'],
        )
        assert.deepEqual(clockTextsFromSeconds(3723.456, [TIME_UNIT.seconds]), ['03'])
    })
})

describe('createEditDraft', () => {
    it('creates a number draft with the formatted current value', () => {
        const draft = createEditDraft(NUMBER_MINUTES_FORMAT, 90)

        assert.deepEqual(draft, {
            kind: TIME_FORMAT_KIND.number,
            unit: TIME_UNIT.minutes,
            text: '1.5',
            initialText: '1.5',
        })
    })

    it('creates a clock draft with padded initial segments', () => {
        const draft = createEditDraft(
            { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.milliseconds },
            3723.456,
        )

        assert.deepEqual(draft, {
            kind: TIME_FORMAT_KIND.clock,
            upTo: TIME_UNIT.milliseconds,
            units: TIME_UNITS,
            texts: ['1', '02', '03', '456'],
            initialTexts: ['1', '02', '03', '456'],
        })
    })
})

describe('draft setters', () => {
    it('replaces number text without changing the initial text', () => {
        const draft = numberDraft()
        const updated = setNumberText(draft, '2')

        assert.equal(updated.text, '2')
        assert.equal(updated.initialText, '90')
    })

    it('replaces one clock segment without changing the initial segments', () => {
        const draft = clockDraft()
        const updated = setClockText(draft, 1, '05')

        assert.deepEqual(updated.texts, ['1', '05', '03'])
        assert.deepEqual(updated.initialTexts, ['1', '02', '03'])
    })

    it('rejects an unsupported clock segment index', () => {
        assert.throws(
            () => setClockText(clockDraft(), 9, '00'),
            /Unsupported clock segment index: 9/,
        )
    })
})

describe('isDraftUnchanged', () => {
    it('detects unchanged number drafts', () => {
        const draft = numberDraft()

        assert.equal(isDraftUnchanged(draft), true)
        assert.equal(isDraftUnchanged(setNumberText(draft, '2')), false)
    })

    it('detects unchanged clock drafts', () => {
        const draft = clockDraft()

        assert.equal(isDraftUnchanged(draft), true)
        assert.equal(isDraftUnchanged(setClockText(draft, 2, '04')), false)
    })
})

describe('parseDraft', () => {
    it('parses number drafts into seconds', () => {
        assert.equal(parseDraft(createEditDraft(NUMBER_MINUTES_FORMAT, 90)), 90)
    })

    it('parses clock drafts into seconds', () => {
        assert.equal(parseDraft(clockDraft()), 3723)
    })

    it('reports invalid number text as an input error', () => {
        assert.throws(() => parseDraft(setNumberText(numberDraft(), 'abc')), InvalidTimeInputError)
    })

    it('reports invalid clock text as an input error', () => {
        assert.throws(() => parseDraft(setClockText(clockDraft(), 1, 'x')), InvalidTimeInputError)
    })
})

describe('number stepping', () => {
    it('steps in the draft unit', () => {
        const draft = createEditDraft(NUMBER_MINUTES_FORMAT, 90) as NumberEditDraft

        assert.equal(stepNumberDraft(draft, 1).text, '2.5')
        assert.equal(stepNumberDraft(draft, -1).text, '0.5')
    })

    it('does not step below zero', () => {
        const draft = createEditDraft(NUMBER_FORMAT, 0) as NumberEditDraft

        assert.equal(stepNumberDraft(draft, -1), draft)
    })

    it('leaves invalid transient text untouched', () => {
        const draft = setNumberText(numberDraft(), 'abc')

        assert.equal(stepNumberDraft(draft, 1), draft)
    })

    it('rethrows unexpected parsing failures', () => {
        const unexpected = new Error('Unexpected number parse failure')
        parseOverrides.numberError = unexpected

        assert.throws(
            () => stepNumberDraft(numberDraft(), 1),
            (error) => error === unexpected,
        )
    })
})

describe('clock stepping', () => {
    it('carries an upward step into the next segment', () => {
        const draft = createEditDraft(CLOCK_FORMAT, 3600 + 2 * 60 + 59) as ClockEditDraft

        assert.deepEqual(stepClockDraft(draft, 2, 1).texts, ['1', '03', '00'])
    })

    it('carries a downward step into the previous segment', () => {
        const draft = createEditDraft(CLOCK_FORMAT, 3600) as ClockEditDraft

        assert.deepEqual(stepClockDraft(draft, 1, -1).texts, ['0', '59', '00'])
    })

    it('does not step below zero', () => {
        const draft = createEditDraft(CLOCK_FORMAT, 0) as ClockEditDraft

        assert.equal(stepClockDraft(draft, 0, -1), draft)
    })

    it('leaves invalid transient text untouched', () => {
        const draft = setClockText(clockDraft(), 1, 'x')

        assert.equal(stepClockDraft(draft, 1, 1), draft)
    })

    it('rejects an unsupported clock segment index', () => {
        assert.throws(
            () => stepClockDraft(clockDraft(), 9, 1),
            /Unsupported clock segment index: 9/,
        )
    })

    it('rethrows unexpected parsing failures', () => {
        const unexpected = new Error('Unexpected clock parse failure')
        parseOverrides.clockError = unexpected

        assert.throws(
            () => stepClockDraft(clockDraft(), 1, 1),
            (error) => error === unexpected,
        )
    })
})

describe('buildDraftErrorMessage', () => {
    it('uses the current value as the number example', () => {
        assert.equal(
            buildDraftErrorMessage(createEditDraft(NUMBER_MINUTES_FORMAT, 90), 90),
            `Enter a number in ${TIME_UNIT.minutes} without the unit, for example "1.5".`,
        )
    })

    it('lists every clock field for the rejected precision', () => {
        assert.equal(
            buildDraftErrorMessage(
                createEditDraft({ kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.milliseconds }, 0),
                0,
            ),
            `Enter digits only in every field (${TIME_UNITS.join(', ')}). Empty fields are not allowed.`,
        )
    })
})
