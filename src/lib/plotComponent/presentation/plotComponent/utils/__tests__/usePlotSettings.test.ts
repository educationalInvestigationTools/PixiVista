// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import {
    ChangeCanvasResolutionCommand,
    ChangeCanvasResolutionCommandLabel,
} from '@/application/commands/changeCanvasResolutionCommand'
import {
    ChangeThemeCommand,
    ChangeThemeCommandLabel,
} from '@/application/commands/changeThemeCommand'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { ThemeName } from '@/infrastructure/themes/theme'
import {
    plotSettingIds,
    usePlotSettings,
} from '@/plotComponent/presentation/plotComponent/utils/usePlotSettings'
import { ChoiceTreeNode } from '@/presentation/settingsComponent/settingsTreeNodes'
import { EventMediator } from '@/utils/eventMediator'
import { afterEach, describe, it } from 'vitest'

afterEach(() => {
    themeManager.setTheme('dark')
})

function createFixture() {
    const mediator = new EventMediator()
    const themeCommands: ThemeName[] = []
    const resolutionCommands: number[] = []

    mediator.addHandler<ChangeThemeCommand>(ChangeThemeCommandLabel, async (command) => {
        themeCommands.push(command.theme)
    })
    mediator.addHandler<ChangeCanvasResolutionCommand>(
        ChangeCanvasResolutionCommandLabel,
        async (command) => {
            resolutionCommands.push(command.proportion)
        },
    )

    const settings = usePlotSettings({ getEventMediator: () => mediator })

    return {
        settings,
        themeCommands,
        resolutionCommands,
    }
}

function choiceValueAt(
    settings: ReturnType<typeof usePlotSettings>,
    treeIndex: number,
    childIndex: number,
) {
    const tree = settings.settingsTrees.value[treeIndex]
    assert.ok(tree)
    const child = tree.children[childIndex]
    assert.ok(child instanceof ChoiceTreeNode)
    return child.choice.value
}

describe('usePlotSettings', () => {
    it('exposes the plot settings tree and its default values', () => {
        const { settings } = createFixture()

        assert.deepEqual(
            settings.settingsTrees.value.map((tree) => tree.id),
            ['visibility-settings', 'plot-settings', 'personalization-settings', 'quality'],
        )
        assert.equal(settings.heightPerChannel.value, 100)
        assert.equal(settings.showMetricsPanel.value, true)
        assert.equal(settings.showAnnotationsPanel.value, true)
        assert.equal(settings.canvasResolution.value, 0.2)
        assert.equal(choiceValueAt(settings, 0, 0), true)
        assert.equal(choiceValueAt(settings, 1, 0), 100)
    })

    it('updates panel visibility and channel height choices', () => {
        const { settings } = createFixture()

        settings.updateSettingChoice({ id: plotSettingIds.showMetrics, value: false })
        settings.updateSettingChoice({ id: plotSettingIds.showAnnotations, value: false })
        settings.updateSettingChoice({ id: plotSettingIds.heightPerChannel, value: 140 })

        assert.equal(settings.showMetricsPanel.value, false)
        assert.equal(settings.showAnnotationsPanel.value, false)
        assert.equal(settings.heightPerChannel.value, 140)
        assert.equal(choiceValueAt(settings, 0, 0), false)
        assert.equal(choiceValueAt(settings, 0, 1), false)
        assert.equal(choiceValueAt(settings, 1, 0), 140)
    })

    it('applies theme changes through the theme manager and event mediator', async () => {
        const { settings, themeCommands } = createFixture()

        settings.updateSettingChoice({ id: plotSettingIds.theme, value: 'light' })
        await Promise.resolve()

        assert.equal(settings.themeMode.value, 'light')
        assert.equal(themeManager.CurrentTheme, 'light')
        assert.deepEqual(themeCommands, ['light'])

        settings.applyTheme('dark')
        await Promise.resolve()

        assert.deepEqual(themeCommands, ['light', 'dark'])
    })

    it('publishes canvas resolution changes', async () => {
        const { settings, resolutionCommands } = createFixture()

        settings.updateSettingChoice({ id: plotSettingIds.canvasResolution, value: 0.5 })
        await Promise.resolve()

        assert.equal(settings.canvasResolution.value, 0.5)
        assert.deepEqual(resolutionCommands, [0.5])
    })
})
