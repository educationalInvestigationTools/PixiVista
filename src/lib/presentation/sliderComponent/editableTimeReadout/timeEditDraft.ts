import {
    CLOCK_SEGMENT_COUNT,
    CLOCK_SEGMENT_DIGITS,
    InvalidTimeInputError,
    TIME_FORMAT_KIND,
    TIME_UNITS,
    assertClockSegmentState,
    formatClockSegments,
    formatNumberValue,
    parseClockSegments,
    parseNumberValue,
    unitToSeconds,
    type TimeFormat,
    type TimeUnit,
} from '@/utils/timeFormatters'

export type NumberEditDraft = {
    readonly kind: typeof TIME_FORMAT_KIND.number
    readonly unit: TimeUnit
    readonly text: string
    readonly initialText: string
}

export type ClockEditDraft = {
    readonly kind: typeof TIME_FORMAT_KIND.clock
    readonly upTo: TimeUnit
    readonly units: readonly TimeUnit[]
    readonly texts: readonly string[]
    readonly initialTexts: readonly string[]
}

export type TimeEditDraft = NumberEditDraft | ClockEditDraft

export function clockUnitsUpTo(upTo: TimeUnit): readonly TimeUnit[] {
    return TIME_UNITS.slice(0, CLOCK_SEGMENT_COUNT[upTo])
}

export function clockTextsFromSeconds(seconds: number, units: readonly TimeUnit[]): string[] {
    const segments = formatClockSegments(seconds)
    return units.map((unit) => String(segments[unit]).padStart(CLOCK_SEGMENT_DIGITS[unit], '0'))
}

export function createEditDraft(format: TimeFormat, valueSeconds: number): TimeEditDraft {
    if (format.kind === TIME_FORMAT_KIND.number) {
        const text = formatNumberValue(valueSeconds, format.unit)
        return {
            kind: TIME_FORMAT_KIND.number,
            unit: format.unit,
            text,
            initialText: text,
        }
    }

    if (format.kind === TIME_FORMAT_KIND.clock) {
        const units = clockUnitsUpTo(format.upTo)
        const texts = clockTextsFromSeconds(valueSeconds, units)
        assertClockSegmentState(units, texts, format.upTo)
        return {
            kind: TIME_FORMAT_KIND.clock,
            upTo: format.upTo,
            units,
            texts,
            initialTexts: [...texts],
        }
    }

    throw new Error(`Unsupported time format kind: ${JSON.stringify(format)}`)
}

export function setNumberText(draft: NumberEditDraft, text: string): NumberEditDraft {
    return { ...draft, text }
}

export function setClockText(draft: ClockEditDraft, index: number, text: string): ClockEditDraft {
    const current = draft.texts[index]
    if (current === undefined) {
        throw new Error(`Unsupported clock segment index: ${index}`)
    }

    const texts = [...draft.texts]
    texts[index] = text
    return { ...draft, texts }
}

export function isDraftUnchanged(draft: TimeEditDraft): boolean {
    if (draft.kind === TIME_FORMAT_KIND.number) {
        return draft.text === draft.initialText
    }

    if (draft.kind === TIME_FORMAT_KIND.clock) {
        return (
            draft.texts.length === draft.initialTexts.length &&
            draft.texts.every((text, index) => text === draft.initialTexts[index])
        )
    }

    throw new Error(`Unsupported time draft kind: ${JSON.stringify(draft)}`)
}

export function parseDraft(draft: TimeEditDraft): number {
    if (draft.kind === TIME_FORMAT_KIND.number) {
        return parseNumberValue(draft.text, draft.unit)
    }

    if (draft.kind === TIME_FORMAT_KIND.clock) {
        return parseClockSegments(draft.texts, draft.upTo)
    }

    throw new Error(`Unsupported time draft kind: ${JSON.stringify(draft)}`)
}

export function stepNumberDraft(draft: NumberEditDraft, direction: number): NumberEditDraft {
    try {
        const current = parseNumberValue(draft.text, draft.unit)
        const next = current + direction * unitToSeconds(1, draft.unit)
        if (next < 0) return draft
        return setNumberText(draft, formatNumberValue(next, draft.unit))
    } catch (error) {
        if (error instanceof InvalidTimeInputError) return draft
        throw error
    }
}

export function stepClockDraft(
    draft: ClockEditDraft,
    index: number,
    direction: number,
): ClockEditDraft {
    const unit = draft.units[index]
    if (unit === undefined) {
        throw new Error(`Unsupported clock segment index: ${index}`)
    }

    try {
        const current = parseClockSegments(draft.texts, draft.upTo)
        const next = current + direction * unitToSeconds(1, unit)
        if (next < 0) return draft
        return { ...draft, texts: clockTextsFromSeconds(next, draft.units) }
    } catch (error) {
        if (error instanceof InvalidTimeInputError) return draft
        throw error
    }
}

export function buildDraftErrorMessage(draft: TimeEditDraft, valueSeconds: number): string {
    if (draft.kind === TIME_FORMAT_KIND.number) {
        const example = formatNumberValue(valueSeconds, draft.unit)
        return `Enter a number in ${draft.unit} without the unit, for example "${example}".`
    }

    if (draft.kind === TIME_FORMAT_KIND.clock) {
        return `Enter digits only in every field (${draft.units.join(', ')}). Empty fields are not allowed.`
    }

    throw new Error(`Unsupported time draft kind: ${JSON.stringify(draft)}`)
}
