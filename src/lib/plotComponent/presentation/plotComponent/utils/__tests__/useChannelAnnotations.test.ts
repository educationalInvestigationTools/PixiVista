import assert from 'node:assert/strict'
import {
    SignalSourceBuildData,
    SignalSourceManager,
} from '@/plotComponent/application/interfaces/signalSource'
import {
    ChangeChannelVisibilityCommand,
    ChangeChannelVisibilityCommandEventLabel,
} from '@/plotComponent/application/commands/changeChannelVisibilityCommand'
import { useChannelAnnotations } from '@/plotComponent/presentation/plotComponent/utils/useChannelAnnotations'
import { EventMediator } from '@/utils/eventMediator'
import { describe, it } from 'vitest'

function createFixture() {
    const manager = new SignalSourceManager()
    manager.addSignalBuildData('mock', new SignalSourceBuildData(180, 'Fpz-Cz'))
    manager.addSignalBuildData('mock', new SignalSourceBuildData(180, 'Pz-Oz'))

    const mediator = new EventMediator()
    const visibilityCommands: ChangeChannelVisibilityCommand[] = []
    mediator.addHandler<ChangeChannelVisibilityCommand>(
        ChangeChannelVisibilityCommandEventLabel,
        async (command) => {
            visibilityCommands.push(command)
        },
    )

    const annotations = useChannelAnnotations({ signalSourcesManager: manager })

    return {
        annotations,
        mediator,
        visibilityCommands,
    }
}

describe('useChannelAnnotations', () => {
    it('builds the channel annotation tree and counts visible channels', () => {
        const { annotations, mediator } = createFixture()

        assert.equal(annotations.annotations.value.length, 0)
        assert.equal(annotations.visibleChannels.value, 0)

        annotations.rebuild(mediator)

        const root = annotations.annotations.value[0]
        assert.ok(root)
        assert.equal(root.id, 'channels')
        assert.equal(root.label, 'Channels')
        assert.deepEqual(
            root.children.map((child) => child.id),
            ['channel:Fpz-Cz', 'channel:Pz-Oz'],
        )
        assert.equal(annotations.visibleChannels.value, 2)
    })

    it('publishes a visibility command for each channel when the root changes', () => {
        const { annotations, mediator, visibilityCommands } = createFixture()

        annotations.rebuild(mediator)
        annotations.annotations.value[0]!.updateVisibility(false)

        assert.equal(annotations.visibleChannels.value, 0)
        assert.deepEqual(
            visibilityCommands.map((command) => command.channelLabel),
            ['Fpz-Cz', 'Pz-Oz'],
        )
        assert.ok(visibilityCommands.every((command) => command.visibility === false))
    })
})
