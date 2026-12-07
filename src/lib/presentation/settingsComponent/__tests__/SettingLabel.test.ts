// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import SettingLabel from '../SettingLabel.vue'

const DESCRIPTION = 'Height in pixels reserved for each signal channel.'

type Fixture = {
    readonly container: HTMLElement
    destroy: () => void
}

const fixtures: Fixture[] = []

afterEach(() => {
    while (fixtures.length > 0) {
        fixtures.pop()!.destroy()
    }
    document.body.replaceChildren()
})

function mountLabel(description?: string): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () => h(SettingLabel, { label: 'Channel height', description }),
    })
    app.mount(container)

    const fixture: Fixture = {
        container,
        destroy() {
            app.unmount()
            container.remove()
        },
    }

    fixtures.push(fixture)
    return fixture
}

type TwoLabelsFixture = Fixture & {
    readonly triggers: [HTMLButtonElement, HTMLButtonElement]
}

function mountTwoLabels(): TwoLabelsFixture {
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () => h('div', [
            h(SettingLabel, { label: 'First label', description: 'First description.' }),
            h(SettingLabel, { label: 'Second label', description: 'Second description.' }),
        ]),
    })
    app.mount(container)

    const triggers = container.querySelectorAll<HTMLButtonElement>('.setting-label--interactive')
    assert.equal(triggers.length, 2)

    const fixture: TwoLabelsFixture = {
        container,
        triggers: [triggers[0]!, triggers[1]!],
        destroy() {
            app.unmount()
            container.remove()
        },
    }

    fixtures.push(fixture)
    return fixture
}

function triggerOf(container: HTMLElement): HTMLButtonElement {
    const trigger = container.querySelector<HTMLButtonElement>('.setting-label--interactive')
    assert.ok(trigger)
    return trigger
}

function hasTooltip(): boolean {
    return document.body.querySelector('.setting-label__tooltip') !== null
}

function countTooltips(): number {
    return document.body.querySelectorAll('.setting-label__tooltip').length
}

function tooltipOf(): HTMLElement {
    const tooltip = document.body.querySelector<HTMLElement>('.setting-label__tooltip')
    assert.ok(tooltip)
    return tooltip
}

function pointerEvent(type: string, pointerType: string): PointerEvent {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        isPrimary: true,
        pointerType,
    })
}

function clickEvent(): MouseEvent {
    return new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: 1,
    })
}

async function openTooltip(trigger: HTMLButtonElement): Promise<HTMLElement> {
    trigger.dispatchEvent(clickEvent())
    await nextTick()
    return tooltipOf()
}

async function clickOutside() {
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.dispatchEvent(pointerEvent('pointerdown', 'mouse'))
    outside.dispatchEvent(clickEvent())
    await nextTick()
}

describe('SettingLabel', () => {
    it('renders a plain span when there is no description', () => {
        const fixture = mountLabel()
        const label = fixture.container.querySelector<HTMLElement>('.setting-label')

        assert.ok(label)
        assert.equal(label.tagName, 'SPAN')
        assert.equal(label.textContent?.trim(), 'Channel height')
        assert.ok(fixture.container.querySelector('.setting-label--interactive') === null)
        assert.equal(hasTooltip(), false)
    })

    it('renders a plain span when the description is empty', () => {
        const fixture = mountLabel('')

        assert.ok(fixture.container.querySelector('.setting-label'))
        assert.ok(fixture.container.querySelector('.setting-label--interactive') === null)
        assert.equal(hasTooltip(), false)
    })

    it('renders an interactive label when a description is provided', () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        assert.equal(trigger.tagName, 'BUTTON')
        assert.equal(trigger.getAttribute('type'), 'button')
        assert.equal(trigger.getAttribute('aria-expanded'), 'false')
        assert.equal(hasTooltip(), false)
    })

    it('opens the tooltip on click and closes it again', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        const tooltip = await openTooltip(trigger)

        assert.equal(tooltip.getAttribute('role'), 'tooltip')
        assert.match(tooltip.textContent ?? '', /Channel height/)
        assert.match(tooltip.textContent ?? '', /Height in pixels reserved/)
        assert.equal(trigger.getAttribute('aria-expanded'), 'true')
        assert.equal(trigger.getAttribute('aria-controls'), tooltip.id)
        assert.equal(trigger.getAttribute('aria-describedby'), tooltip.id)

        trigger.dispatchEvent(clickEvent())
        await nextTick()

        assert.equal(hasTooltip(), false)
        assert.equal(trigger.getAttribute('aria-expanded'), 'false')
        assert.equal(trigger.getAttribute('aria-controls'), null)
        assert.equal(trigger.getAttribute('aria-describedby'), null)
    })

    it('highlights on mouse hover without opening the tooltip', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        await nextTick()

        assert.equal(trigger.classList.contains('setting-label--active'), true)
        assert.equal(hasTooltip(), false)

        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        await nextTick()

        assert.equal(trigger.classList.contains('setting-label--active'), false)
    })

    it('ignores touch pointers for the hover highlight', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'touch'))
        await nextTick()

        assert.equal(trigger.classList.contains('setting-label--active'), false)
        assert.equal(hasTooltip(), false)
    })

    it('opens on a touch tap and stays highlighted while open', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'touch'))
        await openTooltip(trigger)

        assert.equal(trigger.classList.contains('setting-label--active'), true)

        trigger.dispatchEvent(clickEvent())
        await nextTick()

        assert.equal(hasTooltip(), false)
        assert.equal(trigger.classList.contains('setting-label--active'), false)
    })

    it('closes when clicking outside the label and the tooltip', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)
        await openTooltip(trigger)

        await clickOutside()

        assert.equal(hasTooltip(), false)
        assert.equal(trigger.getAttribute('aria-expanded'), 'false')
    })

    it('stays open while clicking inside the tooltip', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)
        const tooltip = await openTooltip(trigger)

        tooltip.dispatchEvent(pointerEvent('pointerdown', 'mouse'))
        tooltip.dispatchEvent(clickEvent())
        await nextTick()

        assert.equal(hasTooltip(), true)
        assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    })

    it('closes on Escape', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)
        await openTooltip(trigger)

        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        trigger.dispatchEvent(event)
        await nextTick()

        assert.equal(event.defaultPrevented, false)
        assert.equal(hasTooltip(), false)
    })

    it('closes on Escape when the focus is outside the trigger', async () => {
        const fixture = mountLabel(DESCRIPTION)
        await openTooltip(triggerOf(fixture.container))

        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        document.body.dispatchEvent(event)
        await nextTick()

        assert.equal(hasTooltip(), false)
    })

    it('closes when the page scrolls', async () => {
        const fixture = mountLabel(DESCRIPTION)
        await openTooltip(triggerOf(fixture.container))

        window.dispatchEvent(new Event('scroll'))
        await nextTick()

        assert.equal(hasTooltip(), false)
    })

    it('moves focus to the hovered label so keyboard activation targets it', async () => {
        const fixture = mountTwoLabels()
        const [first, second] = fixture.triggers

        first.dispatchEvent(clickEvent())
        first.focus()
        await nextTick()

        assert.equal(document.activeElement === first, true)
        assert.equal(countTooltips(), 1)

        second.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === second, true)
        assert.equal(second.classList.contains('setting-label--active'), true)
        assert.equal(countTooltips(), 1)

        second.dispatchEvent(clickEvent())
        await nextTick()

        assert.equal(document.activeElement === second, true)
        assert.equal(countTooltips(), 1)
        assert.match(tooltipOf().textContent ?? '', /Second label/)
        assert.equal(first.getAttribute('aria-expanded'), 'false')
        assert.equal(second.getAttribute('aria-expanded'), 'true')
    })

    it('does not steal focus from a control outside the labels', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)
        const control = document.createElement('button')
        document.body.append(control)
        control.focus()

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === control, true)
        assert.equal(trigger.classList.contains('setting-label--active'), true)
    })

    it('clears pointer focus when the pointer leaves the label', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        await nextTick()
        assert.equal(document.activeElement === trigger, true)

        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === trigger, false)
    })

    it('does not activate a label from a keyboard after the pointer leaves', async () => {
        const fixture = mountTwoLabels()
        const [first] = fixture.triggers

        first.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        first.dispatchEvent(pointerEvent('pointerdown', 'mouse'))
        first.dispatchEvent(clickEvent())
        await nextTick()
        assert.equal(countTooltips(), 1)

        first.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === first, false)
        assert.equal(countTooltips(), 1)
    })

    it('keeps keyboard focus when the pointer crosses the label', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.focus()
        trigger.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === trigger, true)
    })

    it('clears focus from a pointer click when the pointer leaves', async () => {
        const fixture = mountLabel(DESCRIPTION)
        const trigger = triggerOf(fixture.container)

        trigger.dispatchEvent(pointerEvent('pointerdown', 'mouse'))
        trigger.dispatchEvent(clickEvent())
        trigger.focus()
        await nextTick()

        trigger.dispatchEvent(pointerEvent('pointerleave', 'mouse'))
        await nextTick()

        assert.equal(document.activeElement === trigger, false)
    })

    it('closes the open tooltip on Escape after focus moved to another label', async () => {
        const fixture = mountTwoLabels()
        const [first, second] = fixture.triggers

        first.dispatchEvent(clickEvent())
        first.focus()
        await nextTick()
        assert.equal(countTooltips(), 1)

        second.dispatchEvent(pointerEvent('pointerenter', 'mouse'))
        await nextTick()
        assert.equal(document.activeElement === second, true)

        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        second.dispatchEvent(event)
        await nextTick()

        assert.equal(countTooltips(), 0)
    })
})
