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

async function openTooltip(container: HTMLElement): Promise<HTMLElement> {
    findTrigger(container).click()
    await nextTick()

    const tooltip = document.body.querySelector<HTMLElement>('.setting-label__tooltip')
    assert.ok(tooltip)
    return tooltip
}

const choiceCases: { name: string; choice: AnyChoice; description: string }[] = [
    {
        name: 'boolean',
        choice: { id: 'demo-boolean', label: 'Demo boolean', description: 'Boolean description.', value: true },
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
        description: 'String description.',
    },
]

describe('SettingsTreeComponent', () => {
    it.each(choiceCases)('forwards the $name choice description to its label', async ({ choice, description }) => {
        const fixture = mountNode(new ChoiceTreeNode(choice))

        const tooltip = await openTooltip(fixture.container)

        assert.match(tooltip.textContent ?? '', new RegExp(choice.label))
        assert.match(tooltip.textContent ?? '', new RegExp(description))
    })

    it('forwards a label node description to its label', async () => {
        const node = new LabelTreeNode('demo-group', 'Demo group', [], 'Group description.')
        const fixture = mountNode(node)

        const tooltip = await openTooltip(fixture.container)

        assert.match(tooltip.textContent ?? '', /Demo group/)
        assert.match(tooltip.textContent ?? '', /Group description\./)
    })

    it('renders a plain label when a choice has no description', () => {
        const fixture = mountNode(new ChoiceTreeNode({
            id: 'demo-plain',
            label: 'Plain setting',
            value: true,
        }))

        assert.ok(fixture.container.querySelector('.setting-label'))
        assert.equal(fixture.container.querySelector('.setting-label--interactive') !== null, false)
    })
})
