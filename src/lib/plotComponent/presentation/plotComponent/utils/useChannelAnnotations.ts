import type {
    SignalSourceBuildData,
    SignalSourceManager,
} from '@/plotComponent/application/interfaces/signalSource'
import {
    ChannelAnnotationNode,
    RootAnnotationNode,
} from '@/plotComponent/presentation/plotComponent/plotAnnotationNode'
import {
    ColorProperty,
    ShapeProperty,
    type AnnotationNode,
} from '@/presentation/annotationsComponent/objectAnnotationData'
import type { EventMediator } from '@/utils/eventMediator'
import { computed, ref } from 'vue'

const channelsRootId = 'channels'
const channelsGroupLabel = 'Channels'
const channelIdPrefix = 'channel:'
const CHANNEL_COLOR = '#ef4444'
const CHANNELS_ROOT_COLOR = '#334155'
const DEFAULT_SHAPE = 'rectangle'

type UseChannelAnnotationsOptions = {
    signalSourcesManager: SignalSourceManager
}

export function buildChannelAnnotationTree(
    signalBuildData: readonly SignalSourceBuildData[],
    eventMediator: EventMediator,
): AnnotationNode[] {
    const channelNodes = signalBuildData.map(
        (signal) =>
            new ChannelAnnotationNode(
                channelIdPrefix + signal.label,
                signal.label,
                new ColorProperty(CHANNEL_COLOR),
                new ShapeProperty(DEFAULT_SHAPE),
                eventMediator,
            ),
    )

    const channelsRoot: RootAnnotationNode = new RootAnnotationNode(
        channelsRootId,
        channelsGroupLabel,
        channelNodes,
        new ColorProperty(CHANNELS_ROOT_COLOR),
        new ShapeProperty(DEFAULT_SHAPE),
    )
    return [channelsRoot]
}

export function useChannelAnnotations({ signalSourcesManager }: UseChannelAnnotationsOptions) {
    const annotations = ref<AnnotationNode[]>([])

    const visibleChannels = computed(() => {
        const channelsNode = annotations.value[0]
        if (channelsNode === undefined) return 0
        return channelsNode.children.reduce((count, node) => {
            return count + (node.visibility.Value ? 1 : 0)
        }, 0)
    })

    function rebuild(eventMediator: EventMediator) {
        annotations.value = buildChannelAnnotationTree(
            signalSourcesManager.allSignalsBuildData,
            eventMediator,
        )
    }

    return {
        annotations,
        visibleChannels,
        rebuild,
    }
}
