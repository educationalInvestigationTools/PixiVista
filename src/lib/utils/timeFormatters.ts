export const TIME_UNIT = {
    hours: 'h',
    minutes: 'm',
    seconds: 's',
    milliseconds: 'ms',
} as const

export type TimeUnit = (typeof TIME_UNIT)[keyof typeof TIME_UNIT]

export const TIME_UNITS: readonly TimeUnit[] = [
    TIME_UNIT.hours,
    TIME_UNIT.minutes,
    TIME_UNIT.seconds,
    TIME_UNIT.milliseconds,
]

export const TIME_FORMAT_KIND = {
    number: 'number',
    clock: 'clock',
} as const

export type TimeFormatKind = (typeof TIME_FORMAT_KIND)[keyof typeof TIME_FORMAT_KIND]

export type TimeFormat =
    | { kind: typeof TIME_FORMAT_KIND.number; unit: TimeUnit }
    | { kind: typeof TIME_FORMAT_KIND.clock; upTo: TimeUnit }

export class InvalidTimeInputError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'InvalidTimeInputError'
    }
}

const MILLISECONDS_PER_SECOND = 1000
const MILLISECOND_DECIMAL_PLACES = String(MILLISECONDS_PER_SECOND).length - 1
const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60

const SECONDS_PER_UNIT: Record<TimeUnit, number> = {
    [TIME_UNIT.hours]: SECONDS_PER_MINUTE * MINUTES_PER_HOUR,
    [TIME_UNIT.minutes]: SECONDS_PER_MINUTE,
    [TIME_UNIT.seconds]: 1,
    [TIME_UNIT.milliseconds]: 1 / MILLISECONDS_PER_SECOND,
}

const MILLISECONDS_PER_UNIT: Record<TimeUnit, number> = {
    [TIME_UNIT.hours]: SECONDS_PER_UNIT[TIME_UNIT.hours] * MILLISECONDS_PER_SECOND,
    [TIME_UNIT.minutes]: SECONDS_PER_UNIT[TIME_UNIT.minutes] * MILLISECONDS_PER_SECOND,
    [TIME_UNIT.seconds]: SECONDS_PER_UNIT[TIME_UNIT.seconds] * MILLISECONDS_PER_SECOND,
    [TIME_UNIT.milliseconds]: SECONDS_PER_UNIT[TIME_UNIT.milliseconds] * MILLISECONDS_PER_SECOND,
}

const NUMBER_DECIMALS: Record<TimeUnit, number> = {
    [TIME_UNIT.hours]: 6,
    [TIME_UNIT.minutes]: 4,
    [TIME_UNIT.seconds]: 3,
    [TIME_UNIT.milliseconds]: 0,
}

export const CLOCK_SEGMENT_COUNT: Record<TimeUnit, number> = {
    [TIME_UNIT.hours]: 1,
    [TIME_UNIT.minutes]: 2,
    [TIME_UNIT.seconds]: 3,
    [TIME_UNIT.milliseconds]: 4,
}

export const CLOCK_SEGMENT_DIGITS: Record<TimeUnit, number> = {
    [TIME_UNIT.hours]: 1,
    [TIME_UNIT.minutes]: 2,
    [TIME_UNIT.seconds]: 2,
    [TIME_UNIT.milliseconds]: 3,
}

export type ClockSegments = Record<TimeUnit, number>

const TIME_UNIT_PATTERN = [...TIME_UNITS].sort((a, b) => b.length - a.length).join('|')
const NUMBER_WITH_UNIT_PATTERN = new RegExp(
    `^\\s*(\\d+(?:\\.\\d+)?)\\s*(${TIME_UNIT_PATTERN})\\s*$`,
)
const NUMBER_ONLY_PATTERN = /^\s*(\d+(?:\.\d+)?)\s*$/
const CLOCK_SEGMENT_INPUT_PATTERN = /^\s*(\d+)\s*$/

export function fmtTime(seconds: number, extended: boolean): string {
    assertTimeSeconds(seconds)
    if (typeof extended !== 'boolean') {
        throw new Error(`Extended flag must be a boolean, received ${String(extended)}`)
    }
    const secondsPerMinute = SECONDS_PER_UNIT[TIME_UNIT.minutes]
    const secondsPerHour = SECONDS_PER_UNIT[TIME_UNIT.hours]
    if (!extended) {
        if (seconds < secondsPerMinute) return `${seconds}s`
        if (seconds < secondsPerHour)
            return seconds % secondsPerMinute === 0
                ? `${seconds / secondsPerMinute}min`
                : `${(seconds / secondsPerMinute).toFixed(1)}min`
        return seconds % secondsPerHour === 0
            ? `${seconds / secondsPerHour}h`
            : `${(seconds / secondsPerHour).toFixed(1)}h`
    } else {
        const s = Math.floor(seconds)
        const hours = Math.floor(s / secondsPerHour)
        const minutes = Math.floor((s % secondsPerHour) / secondsPerMinute)
        const secs = s % secondsPerMinute

        const hh = String(hours).padStart(2, '0')
        const mm = String(minutes).padStart(2, '0')
        const ss = String(secs).padStart(2, '0')

        return `${hh}:${mm}:${ss}`
    }
}

export function formatSecondsAsMinuteSeconds(value: number): string {
    assertTimeSeconds(value)
    const secondsPerMinute = SECONDS_PER_UNIT[TIME_UNIT.minutes]
    const roundedValue = Math.round(value)
    const minutes = Math.floor(roundedValue / secondsPerMinute)
    const seconds = roundedValue % secondsPerMinute
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function assertTimeUnit(unit: unknown): asserts unit is TimeUnit {
    if (typeof unit !== 'string' || !(TIME_UNITS as readonly string[]).includes(unit)) {
        throw new Error(`Unsupported time unit: ${String(unit)}`)
    }
}

function assertTimeSeconds(seconds: number): void {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
        throw new Error(`Time seconds must be a finite number, received ${String(seconds)}`)
    }
    if (seconds < 0) {
        throw new Error(`Time seconds must not be negative, received ${seconds}`)
    }
}

function assertUnitValue(value: number, unit: TimeUnit): void {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`Time value must be a finite number, received ${String(value)}`)
    }
    if (value < 0) {
        throw new Error(`Time value must not be negative, received ${value}`)
    }
    assertTimeUnit(unit)
}

function formatClockSegment(value: number, digits: number): string {
    return String(value).padStart(digits, '0')
}

function parseClockSegment(segment: string | undefined, digits: number | null, max: number | null): number {
    const pattern = digits === null ? /^\d+$/ : new RegExp(`^\\d{${digits}}$`)
    if (segment === undefined || !pattern.test(segment)) {
        throw new Error(`Invalid clock segment: ${String(segment)}`)
    }

    const value = Number(segment)
    if (!Number.isSafeInteger(value)) {
        throw new Error(`Invalid clock segment: ${segment}`)
    }
    if (max !== null && value > max) {
        throw new Error(`Clock segment must be at most ${max}, received ${value}`)
    }
    return value
}

export function secondsToUnit(seconds: number, unit: TimeUnit): number {
    assertTimeSeconds(seconds)
    assertTimeUnit(unit)
    return seconds / SECONDS_PER_UNIT[unit]
}

export function unitToSeconds(value: number, unit: TimeUnit): number {
    assertTimeUnit(unit)
    assertUnitValue(value, unit)
    return value * SECONDS_PER_UNIT[unit]
}

export function formatNumberValue(seconds: number, unit: TimeUnit): string {
    assertTimeUnit(unit)
    const value = secondsToUnit(seconds, unit)
    const fixed = value.toFixed(NUMBER_DECIMALS[unit])
    const exponentMarker = 'e+'
    const exponentIndex = fixed.indexOf(exponentMarker)
    if (exponentIndex !== -1) {
        const digits = fixed.slice(0, exponentIndex).replace('.', '')
        const exponent = Number(fixed.slice(exponentIndex + exponentMarker.length))
        return digits.padEnd(exponent + 1, '0')
    }
    return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed
}

export function formatNumberWithUnit(seconds: number, unit: TimeUnit): string {
    return `${formatNumberValue(seconds, unit)} ${unit}`
}

export function formatClockSegments(seconds: number): ClockSegments {
    assertTimeSeconds(seconds)

    const millisecondsPerHour = MILLISECONDS_PER_UNIT[TIME_UNIT.hours]
    const millisecondsPerMinute = MILLISECONDS_PER_UNIT[TIME_UNIT.minutes]
    const millisecondsPerSecond = MILLISECONDS_PER_UNIT[TIME_UNIT.seconds]
    const totalMilliseconds = Math.floor(seconds * millisecondsPerSecond + 1e-6)
    return {
        [TIME_UNIT.hours]: Math.floor(totalMilliseconds / millisecondsPerHour),
        [TIME_UNIT.minutes]: Math.floor(
            (totalMilliseconds % millisecondsPerHour) / millisecondsPerMinute,
        ),
        [TIME_UNIT.seconds]: Math.floor(
            (totalMilliseconds % millisecondsPerMinute) / millisecondsPerSecond,
        ),
        [TIME_UNIT.milliseconds]: totalMilliseconds % millisecondsPerSecond,
    }
}

export function formatClockTime(seconds: number, upTo: TimeUnit): string {
    assertTimeUnit(upTo)
    const segments = formatClockSegments(seconds)
    return TIME_UNITS.slice(0, CLOCK_SEGMENT_COUNT[upTo])
        .map((unit) => formatClockSegment(segments[unit], CLOCK_SEGMENT_DIGITS[unit]))
        .join(':')
}

export function formatTimeValue(seconds: number, format: TimeFormat): string {
    if (format.kind === TIME_FORMAT_KIND.number)
        return formatNumberWithUnit(seconds, format.unit)
    if (format.kind === TIME_FORMAT_KIND.clock) return formatClockTime(seconds, format.upTo)
    throw new Error(`Unsupported time format: ${JSON.stringify(format)}`)
}

export function parseNumberWithUnit(text: string): { value: number; unit: TimeUnit } {
    if (typeof text !== 'string') {
        throw new Error(`Time text must be a string, received ${String(text)}`)
    }

    const match = NUMBER_WITH_UNIT_PATTERN.exec(text)
    if (match === null) {
        throw new Error(`Invalid time value: ${text}`)
    }

    const rawValue = match[1]
    const rawUnit = match[2]
    if (rawValue === undefined || rawUnit === undefined) {
        throw new Error(`Invalid time value: ${text}`)
    }

    const value = Number(rawValue)
    const unit = rawUnit as TimeUnit
    assertUnitValue(value, unit)
    return { value, unit }
}

export function parseNumberValue(text: string, unit: TimeUnit): number {
    assertTimeUnit(unit)
    if (typeof text !== 'string') {
        throw new Error(`Time text must be a string, received ${String(text)}`)
    }

    const match = NUMBER_ONLY_PATTERN.exec(text)
    if (match === null) {
        throw new InvalidTimeInputError(`Invalid time value without unit: ${text}`)
    }

    const rawValue = match[1]
    if (rawValue === undefined) {
        throw new InvalidTimeInputError(`Invalid time value without unit: ${text}`)
    }

    const value = Number(rawValue)
    if (!Number.isFinite(value)) {
        throw new InvalidTimeInputError(
            `Time value must be a finite number, received ${String(value)}`,
        )
    }

    const seconds = unitToSeconds(value, unit)
    if (!Number.isFinite(seconds)) {
        throw new InvalidTimeInputError(
            `Time seconds must be a finite number, received ${String(seconds)}`,
        )
    }
    return seconds
}

export function parseClockTime(text: string, upTo: TimeUnit): number {
    assertTimeUnit(upTo)
    if (typeof text !== 'string') {
        throw new Error(`Clock text must be a string, received ${String(text)}`)
    }

    const parts = text.trim().split(':')
    if (parts.length !== CLOCK_SEGMENT_COUNT[upTo]) {
        throw new Error(`Invalid clock value for precision ${upTo}: ${text}`)
    }

    const secondsPerHour = SECONDS_PER_UNIT[TIME_UNIT.hours]
    const secondsPerMinute = SECONDS_PER_UNIT[TIME_UNIT.minutes]
    const secondsPerMillisecond = SECONDS_PER_UNIT[TIME_UNIT.milliseconds]
    const millisecondsPerSecond = MILLISECONDS_PER_UNIT[TIME_UNIT.seconds]

    const hours = parseClockSegment(parts[0], null, null)
    const minutes =
        upTo === TIME_UNIT.hours
            ? 0
            : parseClockSegment(
                  parts[1],
                  CLOCK_SEGMENT_DIGITS[TIME_UNIT.minutes],
                  secondsPerMinute - 1,
              )
    const seconds =
        upTo === TIME_UNIT.seconds || upTo === TIME_UNIT.milliseconds
            ? parseClockSegment(
                  parts[2],
                  CLOCK_SEGMENT_DIGITS[TIME_UNIT.seconds],
                  secondsPerMinute - 1,
              )
            : 0
    const milliseconds =
        upTo === TIME_UNIT.milliseconds
            ? parseClockSegment(
                  parts[3],
                  CLOCK_SEGMENT_DIGITS[TIME_UNIT.milliseconds],
                  millisecondsPerSecond - 1,
              )
            : 0

    const totalSeconds =
        hours * secondsPerHour +
        minutes * secondsPerMinute +
        seconds +
        milliseconds * secondsPerMillisecond
    if (!Number.isFinite(totalSeconds)) {
        throw new Error(`Clock value is too large: ${text}`)
    }
    return totalSeconds
}

export function parseClockSegments(texts: readonly string[], upTo: TimeUnit): number {
    assertTimeUnit(upTo)
    if (!Array.isArray(texts)) {
        throw new Error(`Clock segments must be an array, received ${String(texts)}`)
    }

    const segmentCount = CLOCK_SEGMENT_COUNT[upTo]
    if (texts.length !== segmentCount) {
        throw new Error(
            `Clock precision ${upTo} expects ${segmentCount} segments, received ${texts.length}`,
        )
    }

    let totalMilliseconds = 0n
    for (let index = 0; index < segmentCount; index++) {
        const unit = TIME_UNITS[index]
        if (unit === undefined) {
            throw new Error(`Unsupported clock segment index: ${index}`)
        }
        const text = texts[index]
        if (typeof text !== 'string') {
            throw new Error(`Clock segment ${unit} must be a string, received ${String(text)}`)
        }
        const match = CLOCK_SEGMENT_INPUT_PATTERN.exec(text)
        const rawValue = match?.[1]
        if (rawValue === undefined) {
            throw new InvalidTimeInputError(
                `Clock segment ${unit} must contain digits only, received ${text}`,
            )
        }
        const value = Number(rawValue)
        if (!Number.isSafeInteger(value)) {
            throw new InvalidTimeInputError(
                `Clock segment ${unit} must be a safe integer, received ${text}`,
            )
        }
        totalMilliseconds += BigInt(value) * BigInt(MILLISECONDS_PER_UNIT[unit])
    }

    const totalSeconds = Number(`${totalMilliseconds}e-${MILLISECOND_DECIMAL_PLACES}`)
    if (!Number.isFinite(totalSeconds)) {
        throw new InvalidTimeInputError(`Clock value is too large: ${texts.join(':')}`)
    }
    return totalSeconds
}

export function assertClockSegmentState(
    units: readonly TimeUnit[],
    texts: readonly string[],
    upTo: TimeUnit,
): void {
    assertTimeUnit(upTo)
    const segmentCount = CLOCK_SEGMENT_COUNT[upTo]
    const expectedUnits = TIME_UNITS.slice(0, segmentCount)
    if (units.length !== segmentCount) {
        throw new Error(
            `Clock precision ${upTo} expects ${segmentCount} units, received ${units.length}`,
        )
    }
    if (texts.length !== segmentCount) {
        throw new Error(
            `Clock precision ${upTo} expects ${segmentCount} segment texts, received ${texts.length}`,
        )
    }
    for (let index = 0; index < segmentCount; index++) {
        const unit = units[index]
        const expectedUnit = expectedUnits[index]
        if (unit !== expectedUnit) {
            throw new Error(
                `Clock segment unit at index ${index} must be ${String(expectedUnit)} for precision ${upTo}, received ${String(unit)}`,
            )
        }
    }
}
