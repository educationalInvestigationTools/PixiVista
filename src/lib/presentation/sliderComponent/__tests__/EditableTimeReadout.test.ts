// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, nextTick, reactive } from 'vue'
import { afterEach, describe, it, vi } from 'vitest'
import {
    CLOCK_SEGMENT_COUNT,
    TIME_FORMAT_KIND,
    TIME_UNITS,
    TIME_UNIT,
    type TimeFormat,
    type TimeUnit,
} from '@/utils/timeFormatters'
import EditableTimeReadout from '../EditableTimeReadout.vue'

vi.mock('@floating-ui/vue', async () => {
    const { ref } = await import('vue')
    return {
        useFloating: () => ({ floatingStyles: ref({}) }),
        autoUpdate: () => {},
        offset: () => ({}),
        flip: () => ({}),
        shift: () => ({}),
    }
})

const clickOutsideHandlers = vi.hoisted(() => [] as Array<() => void>)
const numberParseOverride = vi.hoisted(() => ({ error: null as Error | null }))

vi.mock('@vueuse/core', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@vueuse/core')>()
    return {
        ...actual,
        onClickOutside: (_target: unknown, handler: () => void) => {
            clickOutsideHandlers.push(handler)
        },
    }
})

vi.mock('@/utils/timeFormatters', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/utils/timeFormatters')>()
    return {
        ...actual,
        parseNumberValue: (text: string, unit: Parameters<typeof actual.parseNumberValue>[1]) => {
            if (numberParseOverride.error !== null) throw numberParseOverride.error
            return actual.parseNumberValue(text, unit)
        },
    }
})

type ReadoutProps = {
    label: string
    valueSeconds: number
    format: TimeFormat
}

const LABEL = 'Window Length'
const DEFAULT_VALUE_SECONDS = 90
const DEFAULT_FORMAT: TimeFormat = { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.seconds }
const HINT_AUTO_HIDE_MS = 3000

let cleanup: (() => void) | null = null

afterEach(() => {
    cleanup?.()
    cleanup = null
    document.body.replaceChildren()
    clickOutsideHandlers.length = 0
    numberParseOverride.error = null
})

function mountReadout(overrides: Partial<ReadoutProps> = {}) {
    const props = reactive<ReadoutProps>({
        label: LABEL,
        valueSeconds: DEFAULT_VALUE_SECONDS,
        format: DEFAULT_FORMAT,
        ...overrides,
    })
    const commits: number[] = []
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () =>
            h(EditableTimeReadout, {
                ...props,
                onCommit: (seconds: number) => commits.push(seconds),
            }),
    })
    app.config.errorHandler = (error) => {
        errors.push(error)
    }
    app.mount(container)
    cleanup = () => {
        app.unmount()
        container.remove()
    }

    return { container, props, commits, errors }
}

function readoutButton(container: HTMLElement): HTMLButtonElement {
    const element = container.querySelector<HTMLButtonElement>('.editable-time__readout')
    assert.ok(element, 'Expected the readout button')
    return element
}

function errorButton(container: HTMLElement): HTMLButtonElement {
    const element = container.querySelector<HTMLButtonElement>('.editable-time__error')
    assert.ok(element, 'Expected the error button')
    return element
}

function numberInput(container: HTMLElement): HTMLInputElement {
    const element = container.querySelector<HTMLInputElement>('.editable-time__number-group input')
    assert.ok(element, 'Expected the number input')
    return element
}

function numberGroup(container: HTMLElement): HTMLElement {
    const element = container.querySelector<HTMLElement>('.editable-time__number-group')
    assert.ok(element, 'Expected the number group')
    return element
}

function clockGroup(container: HTMLElement): HTMLElement {
    const element = container.querySelector<HTMLElement>('.editable-time__clock-group')
    assert.ok(element, 'Expected the clock group')
    return element
}

function clockInputs(container: HTMLElement): HTMLInputElement[] {
    return Array.from(
        container.querySelectorAll<HTMLInputElement>('.editable-time__clock-group input'),
    )
}

function hintElement(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('.editable-time__hint')
}

async function settle() {
    await nextTick()
    await nextTick()
}

async function click(element: Element) {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await settle()
}

async function typeText(input: HTMLInputElement, text: string) {
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
}

async function pressKey(target: EventTarget, key: string) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    await settle()
    return event
}

async function wheel(element: Element, deltaY: number) {
    const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })
    element.dispatchEvent(event)
    await settle()
    return event
}

async function startNumberEdit(container: HTMLElement) {
    await click(readoutButton(container))
    return numberInput(container)
}

async function startClockEdit(container: HTMLElement) {
    await click(readoutButton(container))
    return clockInputs(container)
}

function clockFormat(upTo: TimeUnit): TimeFormat {
    return { kind: TIME_FORMAT_KIND.clock, upTo }
}

describe('readout rendering', () => {
    it('renders the number value in an accessible edit button', () => {
        const { container } = mountReadout()
        const readout = readoutButton(container)

        assert.equal(readout.textContent?.trim(), '90 s')
        assert.equal(readout.title, `Edit ${LABEL}`)
        assert.equal(readout.getAttribute('aria-label'), `Edit ${LABEL}, current value 90 s`)
        assert.equal(readout.getAttribute('type'), 'button')
        assert.equal(container.querySelector('input'), null)
        assert.equal(container.querySelector('.editable-time__error'), null)
    })

    it('renders clock-formatted values', () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })

        assert.equal(readoutButton(container).textContent?.trim(), '1:02:03')
    })

    it('follows value and format changes coming from the parent', async () => {
        const { container, props } = mountReadout()

        props.valueSeconds = 150
        await settle()
        assert.equal(readoutButton(container).textContent?.trim(), '150 s')
        assert.equal(
            readoutButton(container).getAttribute('aria-label'),
            `Edit ${LABEL}, current value 150 s`,
        )

        props.format = clockFormat(TIME_UNIT.seconds)
        await settle()
        assert.equal(readoutButton(container).textContent?.trim(), '0:02:30')
    })
})

describe('number editing', () => {
    it('opens an input with the initial value focused and selected', async () => {
        const { container } = mountReadout({
            format: { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.minutes },
        })

        const input = await startNumberEdit(container)

        assert.equal(input.value, '1.5')
        assert.equal(input.getAttribute('aria-label'), `${LABEL} value in ${TIME_UNIT.minutes}`)
        assert.equal(input.getAttribute('inputmode'), 'decimal')
        assert.equal(input.getAttribute('autocomplete'), 'off')
        assert.equal(input.getAttribute('spellcheck'), 'false')
        assert.equal(
            container.querySelector('.editable-time__unit')?.textContent?.trim(),
            TIME_UNIT.minutes,
        )
        assert.equal(container.querySelector('.editable-time__readout'), null)
        assert.equal(document.activeElement, input)
        assert.equal(input.selectionStart, 0)
        assert.equal(input.selectionEnd, '1.5'.length)
    })

    it('commits the converted value on Enter and restores readout focus', async () => {
        const { container, commits } = mountReadout({
            format: { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.minutes },
        })
        const input = await startNumberEdit(container)
        await typeText(input, '2.5')

        const event = await pressKey(input, 'Enter')

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(commits, [150])
        assert.equal(container.querySelector('input'), null)
        assert.equal(document.activeElement, readoutButton(container))
    })

    it('commits on blur without restoring focus', async () => {
        const { container, commits } = mountReadout()
        const input = await startNumberEdit(container)
        await typeText(input, '42')

        input.blur()
        await settle()

        assert.deepEqual(commits, [42])
        assert.equal(container.querySelector('input'), null)
        assert.equal(document.activeElement, document.body)
    })

    it('cancels on Escape without committing and restores readout focus', async () => {
        const { container, commits } = mountReadout()
        const input = await startNumberEdit(container)
        await typeText(input, '42')

        const event = await pressKey(input, 'Escape')

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(commits, [])
        assert.equal(container.querySelector('input'), null)
        assert.equal(readoutButton(container).textContent?.trim(), '90 s')
        assert.equal(document.activeElement, readoutButton(container))
    })

    it('does not commit unchanged text', async () => {
        const { container, commits } = mountReadout()
        const input = await startNumberEdit(container)

        await pressKey(input, 'Enter')

        assert.deepEqual(commits, [])
        assert.equal(container.querySelector('input'), null)
    })

    it('does not commit text that parses to the current value', async () => {
        const { container, commits } = mountReadout({
            format: { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.minutes },
        })
        const input = await startNumberEdit(container)
        await typeText(input, '1.50')

        await pressKey(input, 'Enter')

        assert.deepEqual(commits, [])
        assert.equal(container.querySelector('input'), null)
    })

    it('steps the value with arrow keys', async () => {
        const { container } = mountReadout()
        const input = await startNumberEdit(container)

        await pressKey(input, 'ArrowUp')
        assert.equal(input.value, '91')

        await pressKey(input, 'ArrowDown')
        await pressKey(input, 'ArrowDown')
        assert.equal(input.value, '89')
    })

    it('does not step below zero', async () => {
        const { container, commits } = mountReadout({ valueSeconds: 0 })
        const input = await startNumberEdit(container)

        await pressKey(input, 'ArrowDown')
        assert.equal(input.value, '0')

        await pressKey(input, 'ArrowUp')
        assert.equal(input.value, '1')

        await pressKey(input, 'Enter')
        assert.deepEqual(commits, [1])
    })

    it('ignores arrow keys when the text is not a valid number', async () => {
        const { container, commits } = mountReadout()
        const input = await startNumberEdit(container)
        await typeText(input, 'abc')

        await pressKey(input, 'ArrowUp')

        assert.equal(input.value, 'abc')
        assert.equal(container.querySelector('.editable-time__error'), null)

        await pressKey(input, 'Escape')
        assert.deepEqual(commits, [])
    })

    it('rethrows unexpected number parsing failures', async () => {
        const unexpected = new Error('Unexpected number parse failure')
        numberParseOverride.error = unexpected
        const { container, errors } = mountReadout()
        const input = await startNumberEdit(container)

        await pressKey(input, 'ArrowUp')

        assert.equal(errors.length, 1)
        assert.equal(errors[0], unexpected)
    })

    it('steps the value with the wheel and prevents page scrolling', async () => {
        const { container } = mountReadout({ valueSeconds: 60 })
        const input = await startNumberEdit(container)

        const upEvent = await wheel(numberGroup(container), -1)
        assert.equal(upEvent.defaultPrevented, true)
        assert.equal(input.value, '61')

        await wheel(numberGroup(container), 1)
        assert.equal(input.value, '60')

        await wheel(numberGroup(container), 0)
        assert.equal(input.value, '60')
    })

    it('keeps the format captured when editing started', async () => {
        const { container, props, commits } = mountReadout()
        const input = await startNumberEdit(container)

        props.format = { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.minutes }
        await settle()
        await typeText(input, '2')
        await pressKey(input, 'Enter')

        assert.deepEqual(commits, [2])
    })

    for (const invalidText of ['', '90 s', 'abc', '-1']) {
        it(`rejects ${JSON.stringify(invalidText)} and focuses the error button`, async () => {
            const { container, commits } = mountReadout()
            const input = await startNumberEdit(container)
            await typeText(input, invalidText)

            await pressKey(input, 'Enter')

            assert.deepEqual(commits, [])
            assert.equal(container.querySelector('input'), null)
            assert.ok(readoutButton(container).classList.contains('editable-time__readout--error'))
            const button = errorButton(container)
            assert.equal(button.getAttribute('aria-expanded'), 'false')
            assert.equal(
                button.getAttribute('aria-label'),
                `Show why the ${LABEL} value was rejected`,
            )
            assert.equal(document.activeElement, button)
        })
    }
})

describe('clock editing', () => {
    const cases = [
        { upTo: TIME_UNIT.hours, values: ['1'], grows: ['2'] },
        { upTo: TIME_UNIT.minutes, values: ['1', '02'], grows: ['2', '2'] },
        { upTo: TIME_UNIT.seconds, values: ['1', '02', '03'], grows: ['2', '2', '2'] },
        {
            upTo: TIME_UNIT.milliseconds,
            values: ['1', '02', '03', '456'],
            grows: ['2', '2', '2', '3'],
        },
    ] as const

    for (const { upTo, values, grows } of cases) {
        it(`opens ${upTo} precision with padded segments and focus`, async () => {
            const { container } = mountReadout({
                valueSeconds: 3723.456,
                format: clockFormat(upTo),
            })

            const inputs = await startClockEdit(container)
            const units = TIME_UNITS.slice(0, CLOCK_SEGMENT_COUNT[upTo])

            assert.equal(inputs.length, values.length)
            assert.deepEqual(
                inputs.map((input) => input.value),
                values,
            )
            assert.deepEqual(
                inputs.map((input) => input.getAttribute('aria-label')),
                units.map((unit) => `${LABEL} ${unit}`),
            )
            assert.equal(
                container.querySelectorAll('.editable-time__separator').length,
                values.length - 1,
            )
            assert.equal(inputs[0]?.getAttribute('inputmode'), 'numeric')
            assert.deepEqual(
                inputs.map((input) => input.style.flexGrow),
                grows,
            )
            assert.equal(document.activeElement, inputs[0])
            assert.equal(inputs[0]?.selectionStart, 0)
            assert.equal(inputs[0]?.selectionEnd, values[0].length)
        })
    }

    it('moves focus between clock segments with left and right arrows', async () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        const rightEvent = await pressKey(inputs[0]!, 'ArrowRight')

        assert.equal(rightEvent.defaultPrevented, true)
        assert.equal(document.activeElement, inputs[1])
        assert.equal(inputs[1]!.selectionStart, 0)
        assert.equal(inputs[1]!.selectionEnd, inputs[1]!.value.length)

        await pressKey(inputs[1]!, 'ArrowRight')
        assert.equal(document.activeElement, inputs[2])

        const leftEvent = await pressKey(inputs[2]!, 'ArrowLeft')

        assert.equal(leftEvent.defaultPrevented, true)
        assert.equal(document.activeElement, inputs[1])
        assert.equal(inputs[1]!.selectionStart, 0)
        assert.equal(inputs[1]!.selectionEnd, inputs[1]!.value.length)
    })

    it('keeps focus on the edge clock segments when arrowing past them', async () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        await pressKey(inputs[0]!, 'ArrowLeft')
        assert.equal(document.activeElement, inputs[0])

        inputs[2]!.focus()
        await settle()
        await pressKey(inputs[2]!, 'ArrowRight')
        assert.equal(document.activeElement, inputs[2])
    })

    it('commits the entered segments on Enter', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '5')
        await typeText(inputs[2]!, '09')
        await typeText(inputs[0]!, '2')

        await pressKey(inputs[0]!, 'Enter')

        assert.deepEqual(commits, [2 * 3600 + 5 * 60 + 9])
        assert.equal(container.querySelector('input'), null)
        assert.equal(readoutButton(container).textContent?.trim(), '1:02:03')
        assert.equal(document.activeElement, readoutButton(container))
    })

    it('does not commit when focus moves inside the clock group', async () => {
        const { container, commits } = mountReadout({
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '05')

        inputs[1]!.focus()
        await settle()

        assert.equal(clockInputs(container).length, 3)
        assert.deepEqual(commits, [])
    })

    it('commits when a clock input blurs', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '05')
        inputs[1]!.focus()
        await settle()

        inputs[1]!.blur()
        await settle()

        assert.deepEqual(commits, [3903])
        assert.equal(container.querySelector('input'), null)
    })

    it('cancels on Escape without committing and restores readout focus', async () => {
        const { container, commits } = mountReadout({
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '05')

        const event = await pressKey(inputs[1]!, 'Escape')

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(commits, [])
        assert.equal(container.querySelector('input'), null)
        assert.equal(readoutButton(container).textContent?.trim(), '0:01:30')
        assert.equal(document.activeElement, readoutButton(container))
    })

    it('does not commit unchanged clock segments', async () => {
        const { container, commits } = mountReadout({
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        await pressKey(inputs[0]!, 'Enter')

        assert.deepEqual(commits, [])
        assert.equal(container.querySelector('input'), null)
    })

    it('steps a segment with arrow keys and normalizes the segments', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3600 + 2 * 60 + 59,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        await pressKey(inputs[2]!, 'ArrowUp')
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', '03', '00'],
        )

        await pressKey(clockInputs(container)[0]!, 'Enter')
        assert.deepEqual(commits, [3600 + 3 * 60])
    })

    it('carries a downward step into the previous segment', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3600,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        await pressKey(inputs[1]!, 'ArrowDown')
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['0', '59', '00'],
        )

        await pressKey(clockInputs(container)[0]!, 'Enter')
        assert.deepEqual(commits, [59 * 60])
    })

    it('does not step a segment below zero', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 0,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        await pressKey(inputs[0]!, 'ArrowDown')

        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['0', '00', '00'],
        )
        await pressKey(clockInputs(container)[0]!, 'Enter')
        assert.deepEqual(commits, [])
    })

    it('ignores arrow keys while a clock segment holds invalid transient text', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, 'x')

        await pressKey(inputs[1]!, 'ArrowUp')

        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', 'x', '03'],
        )
        assert.equal(container.querySelector('.editable-time__error'), null)

        await pressKey(inputs[1]!, 'Escape')
        assert.deepEqual(commits, [])
    })

    it('ignores wheel steps while a clock segment is empty', async () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '')

        const event = await wheel(inputs[1]!, -1)

        assert.equal(event.defaultPrevented, true)
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', '', '03'],
        )
        assert.equal(container.querySelector('.editable-time__error'), null)
    })

    it('surfaces invalid clock text on commit after a best-effort step', async () => {
        const { container, commits } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, 'x')
        await pressKey(inputs[1]!, 'ArrowUp')
        assert.equal(container.querySelector('.editable-time__error'), null)

        await pressKey(inputs[1]!, 'Enter')

        assert.deepEqual(commits, [])
        assert.ok(errorButton(container))
    })

    it('steps the segment under the wheel', async () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        const inputs = await startClockEdit(container)

        const upEvent = await wheel(inputs[1]!, -1)
        assert.equal(upEvent.defaultPrevented, true)
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', '03', '03'],
        )

        await wheel(clockInputs(container)[2]!, 1)
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', '03', '02'],
        )

        await wheel(clockInputs(container)[2]!, 0)
        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['1', '03', '02'],
        )
    })

    it('uses the focused segment for wheel events on the clock group', async () => {
        const { container } = mountReadout({
            valueSeconds: 3723,
            format: clockFormat(TIME_UNIT.seconds),
        })
        await startClockEdit(container)
        assert.equal(document.activeElement, clockInputs(container)[0])

        await wheel(clockGroup(container), -1)

        assert.deepEqual(
            clockInputs(container).map((input) => input.value),
            ['2', '02', '03'],
        )
    })

    for (const invalidText of ['', 'a']) {
        it(`rejects the clock segment ${JSON.stringify(invalidText)}`, async () => {
            const { container, commits } = mountReadout({
                format: clockFormat(TIME_UNIT.seconds),
            })
            const inputs = await startClockEdit(container)
            await typeText(inputs[1]!, invalidText)

            await pressKey(inputs[1]!, 'Enter')

            assert.deepEqual(commits, [])
            assert.equal(container.querySelector('input'), null)
            assert.ok(readoutButton(container).classList.contains('editable-time__readout--error'))
            assert.equal(document.activeElement, errorButton(container))
        })
    }
})

describe('error hint', () => {
    async function showNumberErrorHint(container: HTMLElement) {
        const input = await startNumberEdit(container)
        await typeText(input, '')
        await pressKey(input, 'Enter')
        const button = errorButton(container)
        button.focus()
        await click(button)
        return button
    }

    it('shows the number example for the rejected unit', async () => {
        const { container } = mountReadout({
            format: { kind: TIME_FORMAT_KIND.number, unit: TIME_UNIT.minutes },
        })
        await showNumberErrorHint(container)

        const hint = hintElement()
        assert.ok(hint)
        assert.equal(hint.getAttribute('role'), 'alert')
        assert.equal(
            hint.querySelector('.editable-time__hint-title')?.textContent?.trim(),
            'Invalid format',
        )
        assert.equal(
            hint.querySelector('.editable-time__hint-message')?.textContent?.trim(),
            `Enter a number in ${TIME_UNIT.minutes} without the unit, for example "1.5".`,
        )
        assert.equal(errorButton(container).getAttribute('aria-expanded'), 'true')
    })

    it('lists every clock field for the rejected precision', async () => {
        const { container } = mountReadout({
            valueSeconds: 0,
            format: clockFormat(TIME_UNIT.milliseconds),
        })
        const inputs = await startClockEdit(container)
        await typeText(inputs[1]!, '')
        await pressKey(inputs[1]!, 'Enter')
        const button = errorButton(container)
        button.focus()
        await click(button)

        const hint = hintElement()
        assert.ok(hint)
        assert.equal(
            hint.querySelector('.editable-time__hint-message')?.textContent?.trim(),
            `Enter digits only in every field (${TIME_UNITS.join(', ')}). Empty fields are not allowed.`,
        )
    })

    it('auto-hides after three seconds and clears the error', async () => {
        const { container } = mountReadout()
        const input = await startNumberEdit(container)
        await typeText(input, '')
        await pressKey(input, 'Enter')
        await click(errorButton(container))
        assert.ok(hintElement())

        await new Promise((resolve) => setTimeout(resolve, HINT_AUTO_HIDE_MS - 100))
        await settle()
        assert.ok(hintElement())

        await new Promise((resolve) => setTimeout(resolve, 200))
        await settle()
        assert.equal(hintElement(), null)
        assert.equal(container.querySelector('.editable-time__error'), null)
        assert.equal(
            readoutButton(container).classList.contains('editable-time__readout--error'),
            false,
        )
    })

    it('closes on Escape and restores readout focus', async () => {
        const { container } = mountReadout()
        const button = await showNumberErrorHint(container)
        assert.equal(document.activeElement, button)

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        await settle()

        assert.equal(hintElement(), null)
        assert.equal(container.querySelector('.editable-time__error'), null)
        assert.equal(document.activeElement, readoutButton(container))
    })

    it('closes when the click-outside handler fires', async () => {
        const { container } = mountReadout()
        await showNumberErrorHint(container)
        const handler = clickOutsideHandlers[clickOutsideHandlers.length - 1]
        assert.ok(handler)

        handler()
        await settle()

        assert.equal(hintElement(), null)
        assert.equal(container.querySelector('.editable-time__error'), null)
    })

    it('clears the error and hint when editing starts again', async () => {
        const { container } = mountReadout()
        await showNumberErrorHint(container)

        await click(readoutButton(container))

        assert.equal(hintElement(), null)
        assert.equal(container.querySelector('.editable-time__error'), null)
        assert.ok(numberInput(container))

        await pressKey(numberInput(container), 'Escape')

        assert.equal(
            readoutButton(container).classList.contains('editable-time__readout--error'),
            false,
        )
    })
})
