import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { ChannelLayer } from "@/plotComponent/infrastructure/rendering/channelLayer/channelLayer"
import { ChannelsLayerLayout } from "@/plotComponent/infrastructure/rendering/channelsLayer/channelsLayerLayout"

export class ChannelsLayer extends RenderLayer<ChannelsLayerLayout> {
    private channels: Map<string, ChannelLayer> = new Map()
    private downLabelsLabel?: string

    protected _draw(): void { }

    constructor() {
        super(new ChannelsLayerLayout())
    }

    get VisibleChannels(): number {
        return this.channels.size
    }

    get labelsVisibleChannels(): string[] {
        return [... this.channels.keys()]
    }

    get Children(): RenderLayer<LayoutDesign>[] {
        const children = []
        for (const [labelChild, _] of this.channels) {
            const childValue = this.getByLabel(labelChild)!
            children.push(childValue)
        }
        return children
    }

    getByLabel(label: string): ChannelLayer | undefined {
        return this.channels.get(label)
    }

    /**
     * Updates size and position in a single pass. Plot layer size changes
     * affect both, and running the channels cascade twice is the dominant
     * cost while dragging the channel height.
     */
    updateLayout(sizeData: SizeData, positionData: Point2D) {
        this.layoutDesign.updateSizeData(sizeData)
        this.layoutDesign.updatePosData(positionData)
        this.relayoutChannels()
    }

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this.relayoutChannelPositions()
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this.relayoutChannels()
    }

    addChannels(labels: string[]) {
        for (const label of labels) {
            this.addChannelLayer(label)
        }
        this.relayoutChannels()
        this._needsRendering = true
    }

    applyVisibilityChanges(changes: ReadonlyMap<string, boolean>): boolean {
        let changed = false
        for (const [label, visible] of changes) {
            const exists = this.channels.has(label)
            if (visible && !exists) {
                this.addChannelLayer(label)
                changed = true
            } else if (!visible && exists) {
                this.removeChannelLayer(label)
                changed = true
            }
        }

        if (changed) {
            this._needsRendering = true
        }
        return changed
    }

    private addChannelLayer(label: string) {
        const channelLayer = new ChannelLayer(label)
        this.channels.set(label, channelLayer)
        this.container.addChild(channelLayer.container)
    }

    private removeChannelLayer(label: string): boolean {
        const channelLayer = this.getByLabel(label)
        if (!channelLayer) return false

        this.container.removeChild(channelLayer.container)
        this.channels.delete(label)
        channelLayer.destroy()
        return true
    }

    private relayoutChannels() {
        if (this.channels.size === 0) {
            this.downLabelsLabel = undefined
            return
        }
        const visibleChannels = this.VisibleChannels
        const sizeData = this.layoutDesign.buildChannelSize(visibleChannels)
        let index = 0
        let lastLabel: string | undefined
        for (const [label, channel] of this.channels) {
            channel.updateSize(sizeData)
            channel.updatePosition(this.layoutDesign.buildChannelPos(index, visibleChannels))
            lastLabel = label
            index += 1
        }
        this.syncDownLabels(lastLabel)
    }

    private relayoutChannelPositions() {
        const visibleChannels = this.VisibleChannels
        let index = 0
        for (const channel of this.channels.values()) {
            channel.updatePosition(this.layoutDesign.buildChannelPos(index, visibleChannels))
            index += 1
        }
    }

    /**
     * Down labels belong to the last channel only. Toggling them rebuilds a
     * grid, so only touch the channels whose state actually changes.
     */
    private syncDownLabels(lastLabel: string | undefined) {
        if (this.downLabelsLabel === lastLabel) {
            return
        }
        if (this.downLabelsLabel !== undefined) {
            this.channels.get(this.downLabelsLabel)?.setDownLabelsEnabled(false)
        }
        if (lastLabel !== undefined) {
            this.channels.get(lastLabel)?.setDownLabelsEnabled(true)
        }
        this.downLabelsLabel = lastLabel
    }

    protected _destroy(): void {

    }
}
