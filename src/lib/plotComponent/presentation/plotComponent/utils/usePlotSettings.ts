import { ChangeCanvasResolutionCommand } from '@/application/commands/changeCanvasResolutionCommand'
import { ChangeThemeCommand } from '@/application/commands/changeThemeCommand'
import { themeManager } from '@/infrastructure/themes/themeManager'
import type { ThemeName } from '@/infrastructure/themes/theme'
import type { AnyUpdateChoice } from '@/presentation/settingsComponent/settingsChoice'
import { commonSettingDescriptions } from '@/presentation/settingsComponent/settingDescriptions'
import {
    ChoiceTreeNode,
    LabelTreeNode,
    type SettingsTreeNode,
} from '@/presentation/settingsComponent/settingsTreeNodes'
import type { EventMediator, EventToMediate } from '@/utils/eventMediator'
import { computed, ref, type ComputedRef, type Ref } from 'vue'

export const plotSettingIds = {
    showMetrics: 'show-metrics-panel',
    showAnnotations: 'show-annotations-panel',
    heightPerChannel: 'height-per-channel',
    theme: 'theme-mode',
    canvasResolution: 'canvas-resolution',
} as const

const DEFAULT_HEIGHT_PER_CHANNEL = 100
const DEFAULT_CANVAS_RESOLUTION = 0.2
const HEIGHT_PER_CHANNEL_MIN = 60
const HEIGHT_PER_CHANNEL_MAX = 200

type UsePlotSettingsOptions = {
    getEventMediator: () => EventMediator | null
}

type UsePlotSettings = {
    heightPerChannel: Ref<number>
    showMetricsPanel: Ref<boolean>
    showAnnotationsPanel: Ref<boolean>
    themeMode: Ref<ThemeName>
    canvasResolution: Ref<number>
    settingsTrees: ComputedRef<SettingsTreeNode[]>
    updateSettingChoice: (settingUpdate: AnyUpdateChoice) => void
    applyTheme: (theme: ThemeName) => void
}

export function usePlotSettings({ getEventMediator }: UsePlotSettingsOptions): UsePlotSettings {
    const heightPerChannel = ref(DEFAULT_HEIGHT_PER_CHANNEL)
    const showMetricsPanel = ref(true)
    const showAnnotationsPanel = ref(true)
    const themeMode = ref<ThemeName>(themeManager.CurrentTheme)
    const canvasResolution = ref(DEFAULT_CANVAS_RESOLUTION)

    function publish(command: EventToMediate) {
        void getEventMediator()?.publish(command)
    }

    const settingsTrees = computed<SettingsTreeNode[]>(() => [
        new LabelTreeNode(
            'visibility-settings',
            'Visibility',
            [
                new ChoiceTreeNode({
                    id: plotSettingIds.showMetrics,
                    label: 'Metrics',
                    description: commonSettingDescriptions.metrics,
                    value: showMetricsPanel.value,
                }),
                new ChoiceTreeNode({
                    id: plotSettingIds.showAnnotations,
                    label: 'Annotations',
                    description: commonSettingDescriptions.annotations,
                    value: showAnnotationsPanel.value,
                }),
            ],
            'Panels that can be shown or hidden around the plot.',
        ),
        new LabelTreeNode(
            'plot-settings',
            'Plot',
            [
                new ChoiceTreeNode({
                    id: plotSettingIds.heightPerChannel,
                    label: 'Channel height',
                    description: commonSettingDescriptions.heightPerChannel,
                    value: heightPerChannel.value,
                    min: HEIGHT_PER_CHANNEL_MIN,
                    max: HEIGHT_PER_CHANNEL_MAX,
                    format: (x) => x + ' px',
                }),
            ],
            'Layout options for the plot canvas.',
        ),
        new LabelTreeNode(
            'personalization-settings',
            'Personalization',
            [
                new ChoiceTreeNode({
                    id: plotSettingIds.theme,
                    label: 'Theme',
                    description: commonSettingDescriptions.theme,
                    value: themeMode.value,
                    options: ['dark', 'light'],
                    format: (value: string) => value.charAt(0).toUpperCase() + value.slice(1),
                }),
            ],
            'Appearance settings for the interface.',
        ),
        new LabelTreeNode(
            'quality',
            'Quality',
            [
                new ChoiceTreeNode({
                    id: plotSettingIds.canvasResolution,
                    label: 'Canvas Resolution',
                    description:
                        'Resolution scale of the rendered plot. Higher values look sharper but cost more GPU time.',
                    value: canvasResolution.value,
                    min: 0,
                    max: 1,
                }),
            ],
            'Rendering options that trade performance for image quality.',
        ),
    ])

    function updateSettingChoice(settingUpdate: AnyUpdateChoice) {
        if (settingUpdate.id === plotSettingIds.showMetrics) {
            showMetricsPanel.value = settingUpdate.value as boolean
        }

        if (settingUpdate.id === plotSettingIds.showAnnotations) {
            showAnnotationsPanel.value = settingUpdate.value as boolean
        }

        if (settingUpdate.id === plotSettingIds.theme) {
            themeMode.value = settingUpdate.value as ThemeName
            applyTheme(themeMode.value)
        }

        if (settingUpdate.id === plotSettingIds.heightPerChannel) {
            heightPerChannel.value = settingUpdate.value as number
        }

        if (settingUpdate.id === plotSettingIds.canvasResolution) {
            canvasResolution.value = settingUpdate.value as number
            publish(new ChangeCanvasResolutionCommand(canvasResolution.value))
        }
    }

    function applyTheme(theme: ThemeName) {
        themeManager.setTheme(theme)
        publish(new ChangeThemeCommand(theme))
    }

    return {
        heightPerChannel,
        showMetricsPanel,
        showAnnotationsPanel,
        themeMode,
        canvasResolution,
        settingsTrees,
        updateSettingChoice,
        applyTheme,
    }
}
