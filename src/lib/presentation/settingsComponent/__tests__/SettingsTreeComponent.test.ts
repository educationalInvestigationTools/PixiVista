// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { createApp, h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import SettingsTreeComponent from '../SettingsTreeComponent.vue'
import type { AnyChoice } from '../settingsChoice'
import { ChoiceTreeNode, LabelTreeNode, type SettingsTreeNode } from '../settingsTreeNodes'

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

function mountNode(node: SettingsTreeNode): Fixture {
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
        render: () => h(SettingsTreeComponent, { node }),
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

function findTrigger(container: HTMLElement): HTMLButtonElement {
    const trigger = container.querySelector<HTMLButtonElement>('.setting-label--interactive')
    assert.ok(trigger)
    return trigger
}

function findControl(container: HTMLElement, selector: string): HTMLElement {
    const control = container.querySelector<HTMLElement>(selector)
    assert.ok(control)
    return control
}

function associatedDescription(control: HTMLElement): string {
    const descriptionId = control.getAttribute('aria-describedby')
    assert.ok(descriptionId)

    const description = document.getElementById(descriptionId)
    assert.ok(description)
    return description.textContent?.trim() ?? ''
}

async function openTooltip(container: HTMLElement): Promise<HTMLElement> {
    findTrigger(container).click()
    await nextTick()

    const tooltip = document.body.querySelector<HTMLElement>('.setting-label__tooltip')
    assert.ok(tooltip)
    return tooltip
}

const choiceCases: {
    name: string
    choice: AnyChoice
    controlSelector: string
    description: string
}[] = [
    {
        name: 'boolean',
        choice: { id: 'demo-boolean', label: 'Demo boolean', description: 'Boolean description.', value: true },
        controlSelector: '.toggle-button',
        description: 'Boolean description.',
    },
    {
        name: 'number',
        choice: {
            id: 'demo-number',
            label: 'Demo number',
            description: 'Number description.',
            value: 5,
            min: 0,
            max: 10,
        },
        controlSelector: '.number-control__slider',
        description: 'Number description.',
    },
    {
        name: 'string',
        choice: {
            id: 'demo-string',
            label: 'Demo string',
            description: 'String description.',
            value: 'first',
            options: ['first', 'second'],
        },
        controlSelector: '.string-select__button',
        description: 'String description.',
    },
]

describe('SettingsTreeComponent', () => {
    it.each(choiceCases)('forwards the $name choice description to its label and control', async ({
        choice,
        controlSelector,
        description,
    }) => {
        const fixture = mountNode(new ChoiceTreeNode(choice))

        const trigger = findTrigger(fixture.container)
        assert.equal(trigger.getAttribute('tabindex'), '-1')

        const control = findControl(fixture.container, controlSelector)
        assert.equal(associatedDescription(control), description)

        const tooltip = await openTooltip(fixture.container)

        assert.ok((tooltip.textContent ?? '').includes(choice.label))
        assert.ok((tooltip.textContent ?? '').includes(description))
    })

    it('forwards a label node description to its label', async () => {
        const node = new LabelTreeNode('demo-group', 'Demo group', [], 'Group description.')
        const fixture = mountNode(node)

        const trigger = findTrigger(fixture.container)
        assert.equal(trigger.getAttribute('tabindex'), null)

        const tooltip = await openTooltip(fixture.container)

        assert.ok((tooltip.textContent ?? '').includes('Demo group'))
        assert.ok((tooltip.textContent ?? '').includes('Group description.'))
    })

    it('renders a plain label when a choice has no description', () => {
        const fixture = mountNode(new ChoiceTreeNode({
            id: 'demo-plain',
            label: 'Plain setting',
            value: true,
        }))

        assert.ok(fixture.container.querySelector('.setting-label'))
        assert.ok(fixture.container.querySelector('.setting-label--interactive') === null)

        const control = findControl(fixture.container, '.toggle-button')
        assert.equal(control.getAttribute('aria-describedby'), null)
    })
})
