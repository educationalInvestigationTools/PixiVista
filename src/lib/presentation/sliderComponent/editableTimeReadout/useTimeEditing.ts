import {
    InvalidTimeInputError,
    TIME_FORMAT_KIND,
    type TimeFormat,
    type TimeUnit,
} from '@/utils/timeFormatters'
import { computed, shallowRef } from 'vue'
import {
    buildDraftErrorMessage,
    createEditDraft,
    isDraftUnchanged,
    parseDraft,
    setClockText,
    setNumberText,
    stepClockDraft,
    stepNumberDraft,
    type TimeEditDraft,
} from './timeEditDraft'

export const COMMIT_STATUS = {
    idle: 'idle',
    unchanged: 'unchanged',
    changed: 'changed',
    invalid: 'invalid',
} as const

export type CommitResult =
    | { status: typeof COMMIT_STATUS.idle }
    | { status: typeof COMMIT_STATUS.unchanged }
    | { status: typeof COMMIT_STATUS.changed; seconds: number }
    | { status: typeof COMMIT_STATUS.invalid; message: string }

export type UseTimeEditingOptions = {
    getFormat: () => TimeFormat
    getValueSeconds: () => number
}

export function useTimeEditing(options: UseTimeEditingOptions) {
    const draft = shallowRef<TimeEditDraft | null>(null)

    const isEditing = computed(() => draft.value !== null)
    const numberUnit = computed<TimeUnit | null>(() => {
        const current = draft.value
        return current?.kind === TIME_FORMAT_KIND.number ? current.unit : null
    })
    const numberText = computed(() => {
        const current = draft.value
        return current?.kind === TIME_FORMAT_KIND.number ? current.text : ''
    })
    const clockUnits = computed<readonly TimeUnit[]>(() => {
        const current = draft.value
        return current?.kind === TIME_FORMAT_KIND.clock ? current.units : []
    })
    const clockTexts = computed<readonly string[]>(() => {
        const current = draft.value
        return current?.kind === TIME_FORMAT_KIND.clock ? current.texts : []
    })

    function beginEdit() {
        if (draft.value !== null) return
        draft.value = createEditDraft(options.getFormat(), options.getValueSeconds())
    }

    function cancelEdit() {
        draft.value = null
    }

    function commitEdit(): CommitResult {
        const current = draft.value
        if (current === null) return { status: COMMIT_STATUS.idle }

        if (isDraftUnchanged(current)) {
            draft.value = null
            return { status: COMMIT_STATUS.unchanged }
        }

        let seconds: number
        try {
            seconds = parseDraft(current)
        } catch (error) {
            if (!(error instanceof InvalidTimeInputError)) throw error
            draft.value = null
            return {
                status: COMMIT_STATUS.invalid,
                message: buildDraftErrorMessage(current, options.getValueSeconds()),
            }
        }

        draft.value = null
        if (seconds === options.getValueSeconds()) {
            return { status: COMMIT_STATUS.unchanged }
        }
        return { status: COMMIT_STATUS.changed, seconds }
    }

    function updateNumberText(text: string) {
        const current = draft.value
        if (current?.kind !== TIME_FORMAT_KIND.number) {
            throw new Error(`Expected a number draft, received ${JSON.stringify(current)}`)
        }
        draft.value = setNumberText(current, text)
    }

    function updateClockText(index: number, text: string) {
        const current = draft.value
        if (current?.kind !== TIME_FORMAT_KIND.clock) {
            throw new Error(`Expected a clock draft, received ${JSON.stringify(current)}`)
        }
        draft.value = setClockText(current, index, text)
    }

    function stepNumber(direction: number) {
        const current = draft.value
        if (current?.kind !== TIME_FORMAT_KIND.number) {
            throw new Error(`Expected a number draft, received ${JSON.stringify(current)}`)
        }
        draft.value = stepNumberDraft(current, direction)
    }

    function stepClock(index: number, direction: number) {
        const current = draft.value
        if (current?.kind !== TIME_FORMAT_KIND.clock) {
            throw new Error(`Expected a clock draft, received ${JSON.stringify(current)}`)
        }
        draft.value = stepClockDraft(current, index, direction)
    }

    return {
        isEditing,
        numberUnit,
        numberText,
        clockUnits,
        clockTexts,
        beginEdit,
        cancelEdit,
        commitEdit,
        updateNumberText,
        updateClockText,
        stepNumber,
        stepClock,
    }
}
