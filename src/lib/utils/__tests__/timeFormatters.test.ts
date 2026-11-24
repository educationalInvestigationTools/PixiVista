import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import {
    TIME_FORMAT_KIND,
    TIME_UNIT,
    TIME_UNITS,
    fmtTime,
    formatClockTime,
    formatNumberWithUnit,
    formatSecondsAsMinuteSeconds,
    formatTimeValue,
    parseClockTime,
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
        assert.throws(() => parseClockTime('0:5:3:0', TIME_UNIT.milliseconds), /Invalid clock segment/)
        assert.throws(() => parseClockTime('a:00:00', TIME_UNIT.seconds), /Invalid clock segment/)
    })

    it('throws on unsupported units', () => {
        assert.throws(
            () => parseClockTime('1', 'day' as unknown as TimeUnit),
            /Unsupported time unit/,
        )
    })
})
