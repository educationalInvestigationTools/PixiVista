import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import {
    CLOCK_SEGMENT_COUNT,
    CLOCK_SEGMENT_DIGITS,
    InvalidTimeInputError,
    TIME_FORMAT_KIND,
    TIME_UNIT,
    TIME_UNITS,
    assertClockSegmentState,
    fmtTime,
    formatClockSegments,
    formatClockTime,
    formatNumberValue,
    formatNumberWithUnit,
    formatSecondsAsMinuteSeconds,
    formatTimeValue,
    parseClockSegments,
    parseClockTime,
    parseNumberValue,
    parseNumberWithUnit,
    secondsToUnit,
    unitToSeconds,
} from '../timeFormatters.ts'
import type { TimeFormat, TimeUnit } from '../timeFormatters.ts'

describe('time constants', () => {
    it('exposes the expected unit codes in display order', () => {
        assert.deepEqual(TIME_UNITS, ['h', 'm', 's', 'ms'])
        assert.equal(TIME_UNIT.hours, 'h')
        assert.equal(TIME_UNIT.minutes, 'm')
        assert.equal(TIME_UNIT.seconds, 's')
        assert.equal(TIME_UNIT.milliseconds, 'ms')
    })

    it('exposes the expected format kinds', () => {
        assert.equal(TIME_FORMAT_KIND.number, 'number')
        assert.equal(TIME_FORMAT_KIND.clock, 'clock')
    })

    it('exposes the expected clock segment counts', () => {
        assert.deepEqual(CLOCK_SEGMENT_COUNT, { h: 1, m: 2, s: 3, ms: 4 })
    })

    it('exposes the expected clock segment digit widths', () => {
        assert.deepEqual(CLOCK_SEGMENT_DIGITS, { h: 1, m: 2, s: 2, ms: 3 })
    })
})

describe('fmtTime', () => {
    it('formats short values without extension', () => {
        assert.equal(fmtTime(30, false), '30s')
        assert.equal(fmtTime(90, false), '1.5min')
        assert.equal(fmtTime(120, false), '2min')
        assert.equal(fmtTime(3660, false), '1.0h')
        assert.equal(fmtTime(7200, false), '2h')
    })

    it('formats extended clock values', () => {
        assert.equal(fmtTime(0, true), '00:00:00')
        assert.equal(fmtTime(3723, true), '01:02:03')
    })

    it('throws on invalid input', () => {
        assert.throws(() => fmtTime(-1, false), /negative/)
        assert.throws(() => fmtTime(Number.NaN, false), /finite/)
        assert.throws(
            () => fmtTime(1, 'yes' as unknown as boolean),
            /Extended flag must be a boolean/,
        )
    })
})

describe('formatSecondsAsMinuteSeconds', () => {
    it('formats and rounds values', () => {
        assert.equal(formatSecondsAsMinuteSeconds(0), '00:00')
        assert.equal(formatSecondsAsMinuteSeconds(65), '01:05')
        assert.equal(formatSecondsAsMinuteSeconds(59.6), '01:00')
        assert.equal(formatSecondsAsMinuteSeconds(3599), '59:59')
    })

    it('throws on negative values', () => {
        assert.throws(() => formatSecondsAsMinuteSeconds(-5), /negative/)
    })

    it('throws on non-finite values', () => {
        assert.throws(
            () => formatSecondsAsMinuteSeconds(Number.POSITIVE_INFINITY),
            /finite/,
        )
    })
})

describe('secondsToUnit', () => {
    it('converts seconds to the requested unit', () => {
        assert.equal(secondsToUnit(3600, TIME_UNIT.hours), 1)
        assert.equal(secondsToUnit(60, TIME_UNIT.minutes), 1)
        assert.equal(secondsToUnit(1, TIME_UNIT.seconds), 1)
        assert.equal(secondsToUnit(1, TIME_UNIT.milliseconds), 1000)
    })

    it('throws on negative seconds', () => {
        assert.throws(() => secondsToUnit(-1, TIME_UNIT.seconds), /negative/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => secondsToUnit(1, 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('unitToSeconds', () => {
    it('converts unit values to seconds', () => {
        assert.equal(unitToSeconds(1, TIME_UNIT.hours), 3600)
        assert.equal(unitToSeconds(1.5, TIME_UNIT.minutes), 90)
        assert.equal(unitToSeconds(1, TIME_UNIT.seconds), 1)
        assert.equal(unitToSeconds(1, TIME_UNIT.milliseconds), 0.001)
    })

    it('round-trips with secondsToUnit', () => {
        assert.equal(secondsToUnit(unitToSeconds(1.5, TIME_UNIT.minutes), TIME_UNIT.minutes), 1.5)
    })

    it('throws on negative values', () => {
        assert.throws(() => unitToSeconds(-1, TIME_UNIT.seconds), /negative/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => unitToSeconds(1, 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('formatNumberWithUnit', () => {
    it('converts and appends the requested unit', () => {
        assert.equal(formatNumberWithUnit(1000, TIME_UNIT.hours), '0.277778 h')
        assert.equal(formatNumberWithUnit(1000, TIME_UNIT.minutes), '16.6667 m')
        assert.equal(formatNumberWithUnit(1000, TIME_UNIT.seconds), '1000 s')
        assert.equal(formatNumberWithUnit(1000, TIME_UNIT.milliseconds), '1000000 ms')
    })

    it('keeps smaller values readable', () => {
        assert.equal(formatNumberWithUnit(10, TIME_UNIT.hours), '0.002778 h')
        assert.equal(formatNumberWithUnit(10, TIME_UNIT.minutes), '0.1667 m')
        assert.equal(formatNumberWithUnit(10, TIME_UNIT.seconds), '10 s')
        assert.equal(formatNumberWithUnit(10, TIME_UNIT.milliseconds), '10000 ms')
    })

    it('trims trailing zeros', () => {
        assert.equal(formatNumberWithUnit(60, TIME_UNIT.minutes), '1 m')
        assert.equal(formatNumberWithUnit(0, TIME_UNIT.hours), '0 h')
    })

    it('keeps integer seconds without decimals', () => {
        assert.equal(formatNumberWithUnit(3661, TIME_UNIT.seconds), '3661 s')
    })

    it('shows large hour values without padding or rounding', () => {
        assert.equal(formatNumberWithUnit(300 * 3600, TIME_UNIT.hours), '300 h')
    })

    it('throws on negative seconds', () => {
        assert.throws(() => formatNumberWithUnit(-1, TIME_UNIT.seconds), /negative/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => formatNumberWithUnit(1, 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('formatNumberValue', () => {
    it('formats only the numeric part', () => {
        assert.equal(formatNumberValue(1000, TIME_UNIT.hours), '0.277778')
        assert.equal(formatNumberValue(1000, TIME_UNIT.minutes), '16.6667')
        assert.equal(formatNumberValue(1000, TIME_UNIT.seconds), '1000')
        assert.equal(formatNumberValue(1000, TIME_UNIT.milliseconds), '1000000')
    })

    it('trims trailing zeros without dropping integer digits', () => {
        assert.equal(formatNumberValue(60, TIME_UNIT.minutes), '1')
        assert.equal(formatNumberValue(0, TIME_UNIT.hours), '0')
        assert.equal(formatNumberValue(3661, TIME_UNIT.seconds), '3661')
        assert.equal(formatNumberValue(300 * 3600, TIME_UNIT.hours), '300')
    })

    it('formats large values as plain decimal text that can be edited and parsed', () => {
        const text = '12' + '0'.repeat(29)
        const seconds = parseNumberValue(text, TIME_UNIT.seconds)
        const formatted = formatNumberValue(seconds, TIME_UNIT.seconds)
        assert.equal(seconds, 1.2e30)
        assert.equal(formatted, text)
        assert.equal(parseNumberValue(formatted, TIME_UNIT.seconds), seconds)
    })

    it('throws on negative seconds', () => {
        assert.throws(() => formatNumberValue(-1, TIME_UNIT.seconds), /negative/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => formatNumberValue(1, 'day' as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('formatClockTime', () => {
    it('formats clock values at every depth', () => {
        assert.equal(formatClockTime(1000, TIME_UNIT.hours), '0')
        assert.equal(formatClockTime(1000, TIME_UNIT.minutes), '0:16')
        assert.equal(formatClockTime(1000, TIME_UNIT.seconds), '0:16:40')
        assert.equal(formatClockTime(1000, TIME_UNIT.milliseconds), '0:16:40:000')
    })

    it('does not pad or wrap hours', () => {
        assert.equal(formatClockTime(300 * 3600, TIME_UNIT.hours), '300')
        assert.equal(formatClockTime(300 * 3600, TIME_UNIT.seconds), '300:00:00')
        assert.equal(formatClockTime(300 * 3600, TIME_UNIT.milliseconds), '300:00:00:000')
        assert.equal(formatClockTime(300 * 3600 + 59 * 60 + 59, TIME_UNIT.seconds), '300:59:59')
        assert.equal(formatClockTime(86400, TIME_UNIT.hours), '24')
    })

    it('truncates at the finest displayed field', () => {
        assert.equal(formatClockTime(59.9999, TIME_UNIT.seconds), '0:00:59')
        assert.equal(formatClockTime(59.9999, TIME_UNIT.milliseconds), '0:00:59:999')
        assert.equal(formatClockTime(1.2345, TIME_UNIT.milliseconds), '0:00:01:234')
    })

    it('handles floating point millisecond values', () => {
        assert.equal(formatClockTime(3723.456, TIME_UNIT.milliseconds), '1:02:03:456')
    })

    it('formats zero at every depth', () => {
        assert.equal(formatClockTime(0, TIME_UNIT.hours), '0')
        assert.equal(formatClockTime(0, TIME_UNIT.minutes), '0:00')
        assert.equal(formatClockTime(0, TIME_UNIT.seconds), '0:00:00')
        assert.equal(formatClockTime(0, TIME_UNIT.milliseconds), '0:00:00:000')
    })

    it('throws on negative seconds', () => {
        assert.throws(() => formatClockTime(-1, TIME_UNIT.seconds), /negative/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => formatClockTime(1, 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('formatClockSegments', () => {
    it('returns every segment independently of precision', () => {
        assert.deepEqual(formatClockSegments(0), { h: 0, m: 0, s: 0, ms: 0 })
        assert.deepEqual(formatClockSegments(3723.456), { h: 1, m: 2, s: 3, ms: 456 })
    })

    it('truncates at milliseconds', () => {
        assert.deepEqual(formatClockSegments(59.9999), { h: 0, m: 0, s: 59, ms: 999 })
    })

    it('keeps large hour values', () => {
        assert.deepEqual(formatClockSegments(300 * 3600 + 59 * 60 + 59), {
            h: 300,
            m: 59,
            s: 59,
            ms: 0,
        })
    })

    it('throws on invalid seconds', () => {
        assert.throws(() => formatClockSegments(-1), /negative/)
        assert.throws(() => formatClockSegments(Number.NaN), /finite/)
    })
})

describe('formatTimeValue', () => {
    it('dispatches number formats', () => {
        assert.equal(
            formatTimeValue(1000, { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.seconds }),
            '1000 s',
        )
    })

    it('dispatches clock formats', () => {
        assert.equal(
            formatTimeValue(1000, { kind: TIME_FORMAT_KIND.clock, upTo: TIME_UNIT.seconds }),
            '0:16:40',
        )
    })

    it('throws on unsupported formats', () => {
        assert.throws(
            () => formatTimeValue(1, { kind: 'other' } as unknown as TimeFormat),
            /Unsupported time format/,
        )
    })
})

describe('parseNumberWithUnit', () => {
    it('parses values with units', () => {
        assert.deepEqual(parseNumberWithUnit('1000 s'), { value: 1000, unit: 's' })
        assert.deepEqual(parseNumberWithUnit('1.5h'), { value: 1.5, unit: 'h' })
        assert.deepEqual(parseNumberWithUnit('1000 ms'), { value: 1000, unit: 'ms' })
        assert.deepEqual(parseNumberWithUnit('0.1667 m'), { value: 0.1667, unit: 'm' })
    })

    it('throws on invalid values', () => {
        assert.throws(() => parseNumberWithUnit(''), /Invalid time value/)
        assert.throws(() => parseNumberWithUnit('1000'), /Invalid time value/)
        assert.throws(() => parseNumberWithUnit('1000 days'), /Invalid time value/)
        assert.throws(() => parseNumberWithUnit('abc s'), /Invalid time value/)
        assert.throws(() => parseNumberWithUnit('-1 s'), /Invalid time value/)
    })
})

describe('parseNumberValue', () => {
    it('parses bare numbers in the requested unit', () => {
        assert.equal(parseNumberValue('90', TIME_UNIT.seconds), 90)
        assert.equal(parseNumberValue('1.5', TIME_UNIT.minutes), 90)
        assert.equal(parseNumberValue('0.5', TIME_UNIT.hours), 1800)
        assert.equal(parseNumberValue('500', TIME_UNIT.milliseconds), 0.5)
    })

    it('ignores surrounding whitespace', () => {
        assert.equal(parseNumberValue('  90  ', TIME_UNIT.seconds), 90)
    })

    it('throws when a finite value overflows during conversion to seconds', () => {
        const text = '1' + '0'.repeat(306)
        const value = Number(text)
        assert.ok(Number.isFinite(value))
        assert.equal(unitToSeconds(value, TIME_UNIT.hours), Number.POSITIVE_INFINITY)
        assert.throws(
            () => parseNumberValue(text, TIME_UNIT.hours),
            /Time seconds must be a finite number/,
        )
    })

    it('classifies overflowing values as invalid input', () => {
        assert.throws(
            () => parseNumberValue('1' + '0'.repeat(306), TIME_UNIT.hours),
            InvalidTimeInputError,
        )
        assert.throws(
            () => parseNumberValue('1'.repeat(400), TIME_UNIT.seconds),
            InvalidTimeInputError,
        )
    })

    it('classifies invalid number text as invalid input', () => {
        assert.throws(() => parseNumberValue('', TIME_UNIT.seconds), InvalidTimeInputError)
        assert.throws(() => parseNumberValue('90 s', TIME_UNIT.seconds), InvalidTimeInputError)
        assert.throws(() => parseNumberValue('abc', TIME_UNIT.seconds), InvalidTimeInputError)
        assert.throws(() => parseNumberValue('-1', TIME_UNIT.seconds), InvalidTimeInputError)
    })

    it('throws when a unit or other text is included', () => {
        assert.throws(() => parseNumberValue('', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('90 s', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('abc', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('-1', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('1,5', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('0:30', TIME_UNIT.seconds), /Invalid time value/)
        assert.throws(() => parseNumberValue('1.2e+30', TIME_UNIT.seconds), /Invalid time value/)
    })

    it('classifies non-string text as a state error', () => {
        assert.throws(
            () => parseNumberValue(1 as unknown as string, TIME_UNIT.seconds),
            { name: 'Error', message: /must be a string/ },
        )
    })

    it('classifies unsupported units as a state error', () => {
        assert.throws(
            () => parseNumberValue('1', 'day' as TimeUnit),
            { name: 'Error', message: /Unsupported time unit/ },
        )
    })
})

describe('parseClockTime', () => {
    it('parses values at every depth', () => {
        assert.equal(parseClockTime('300', TIME_UNIT.hours), 1080000)
        assert.equal(parseClockTime('0:16', TIME_UNIT.minutes), 960)
        assert.equal(parseClockTime('0:16:40', TIME_UNIT.seconds), 1000)
        assert.equal(parseClockTime('0:16:40:000', TIME_UNIT.milliseconds), 1000)
        assert.equal(parseClockTime('00:16:40', TIME_UNIT.seconds), 1000)
    })

    it('parses large hour values', () => {
        assert.equal(parseClockTime('300:00:00', TIME_UNIT.seconds), 1080000)
    })

    it('parses milliseconds', () => {
        assert.ok(Math.abs(parseClockTime('1:02:03:456', TIME_UNIT.milliseconds) - 3723.456) < 1e-9)
    })

    it('throws on invalid values', () => {
        assert.throws(() => parseClockTime('0:16:40', TIME_UNIT.milliseconds), /Invalid clock value/)
        assert.throws(() => parseClockTime('0:16', TIME_UNIT.seconds), /Invalid clock value/)
        assert.throws(() => parseClockTime('0:60', TIME_UNIT.minutes), /at most 59/)
        assert.throws(() => parseClockTime('0:00:60', TIME_UNIT.seconds), /at most 59/)
        assert.throws(() => parseClockTime('0:00:00:1000', TIME_UNIT.milliseconds), /Invalid clock segment/)
        assert.throws(() => parseClockTime('a:00:00', TIME_UNIT.seconds), /Invalid clock segment/)
    })

    it('requires the fixed width of each non-hour segment', () => {
        assert.throws(() => parseClockTime('0:5', TIME_UNIT.minutes), /Invalid clock segment/)
        assert.throws(() => parseClockTime('0:05:3', TIME_UNIT.seconds), /Invalid clock segment/)
        assert.throws(() => parseClockTime('0:05:03:0', TIME_UNIT.milliseconds), /Invalid clock segment/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => parseClockTime('1', 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('parseClockSegments', () => {
    it('parses segment lists at every depth', () => {
        assert.equal(parseClockSegments(['300'], TIME_UNIT.hours), 1080000)
        assert.equal(parseClockSegments(['0', '16'], TIME_UNIT.minutes), 960)
        assert.equal(parseClockSegments(['0', '16', '40'], TIME_UNIT.seconds), 1000)
        assert.equal(parseClockSegments(['0', '16', '40', '000'], TIME_UNIT.milliseconds), 1000)
    })

    it('accepts unpadded segment numbers', () => {
        assert.equal(parseClockSegments(['0', '5', '3'], TIME_UNIT.seconds), 303)
    })

    it('passes overflowing segment values through as total seconds', () => {
        assert.equal(parseClockSegments(['0', '90', '0'], TIME_UNIT.seconds), 5400)
        assert.equal(parseClockSegments(['0', '0', '0', '1000'], TIME_UNIT.milliseconds), 1)
    })

    it('gives overflowing milliseconds the same value as canonical segments', () => {
        const canonical = parseClockSegments(['0', '00', '01', '001'], TIME_UNIT.milliseconds)
        assert.equal(canonical, 1.001)
        assert.equal(parseClockSegments(['0', '00', '00', '1001'], TIME_UNIT.milliseconds), canonical)
    })

    it('combines whole seconds and carry before rounding a large total', () => {
        const hours = '3000000000000'
        const canonical = parseClockSegments([hours, '00', '02', '000'], TIME_UNIT.milliseconds)
        assert.equal(canonical, 10_800_000_000_000_002)
        assert.equal(parseClockSegments([hours, '00', '01', '1000'], TIME_UNIT.milliseconds), canonical)
    })

    it('converts a large millisecond total without rounding it first', () => {
        assert.equal(
            parseClockSegments(['2600000000', '00', '00', '001'], TIME_UNIT.milliseconds),
            9_360_000_000_000 + 0.001,
        )
    })

    it('throws when the segment count does not match the precision', () => {
        assert.throws(() => parseClockSegments(['0', '16', '40'], TIME_UNIT.milliseconds), /expects 4 segments/)
        assert.throws(() => parseClockSegments(['0', '16'], TIME_UNIT.seconds), /expects 3 segments/)
    })

    it('classifies desynchronized segment counts as a state error', () => {
        assert.throws(
            () => parseClockSegments(['0', '16'], TIME_UNIT.seconds),
            { name: 'Error', message: /expects 3 segments/ },
        )
    })

    it('classifies non-digit segments as invalid input', () => {
        assert.throws(
            () => parseClockSegments(['0', 'x'], TIME_UNIT.minutes),
            InvalidTimeInputError,
        )
    })

    it('classifies unsafe segment values as invalid input', () => {
        assert.throws(
            () => parseClockSegments(['9'.repeat(400), '00', '00'], TIME_UNIT.seconds),
            InvalidTimeInputError,
        )
    })

    it('throws on empty or non-digit segments', () => {
        assert.throws(() => parseClockSegments([''], TIME_UNIT.hours), /digits only/)
        assert.throws(() => parseClockSegments(['0', 'x'], TIME_UNIT.minutes), /digits only/)
        assert.throws(() => parseClockSegments(['0', '-5', '0'], TIME_UNIT.seconds), /digits only/)
        assert.throws(() => parseClockSegments(['0', '1.5', '0'], TIME_UNIT.seconds), /digits only/)
        assert.throws(() => parseClockSegments(['a', '00', '00'], TIME_UNIT.seconds), /digits only/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => parseClockSegments(['1'], 'day' as TimeUnit),
            /Unsupported time unit/,
        )
    })
})

describe('assertClockSegmentState', () => {
    it('accepts aligned units and texts at every precision', () => {
        for (const upTo of TIME_UNITS) {
            const units = TIME_UNITS.slice(0, CLOCK_SEGMENT_COUNT[upTo])
            const texts = units.map(() => '0')
            assert.doesNotThrow(() => assertClockSegmentState(units, texts, upTo))
        }
    })

    it('throws when the unit count does not match the precision', () => {
        assert.throws(
            () => assertClockSegmentState(TIME_UNITS.slice(0, 2), ['0', '00'], TIME_UNIT.seconds),
            /expects 3 units, received 2/,
        )
    })

    it('throws when the text count does not match the precision', () => {
        assert.throws(
            () => assertClockSegmentState(TIME_UNITS.slice(0, 3), ['0', '00'], TIME_UNIT.seconds),
            /expects 3 segment texts, received 2/,
        )
    })

    it('throws when a unit is out of order for the precision', () => {
        assert.throws(
            () =>
                assertClockSegmentState(
                    [TIME_UNIT.hours, TIME_UNIT.seconds, TIME_UNIT.minutes],
                    ['0', '00', '00'],
                    TIME_UNIT.seconds,
                ),
            /index 1 must be m for precision s, received s/,
        )
    })

    it('throws on an unsupported precision', () => {
        assert.throws(
            () => assertClockSegmentState([], [], 'day' as TimeUnit),
            /Unsupported time unit/,
        )
    })
})
