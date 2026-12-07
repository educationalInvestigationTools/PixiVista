import type { LayoutDesign } from "@/core/rendering/layoutDesign"
import { RenderLayer } from "@/core/rendering/renderLayer"
import type { Point2D } from "@/core/types/point2D"
import type { SizeData } from "@/core/types/sizeData"
import { ChannelLayer } from "@/plotComponent/infrastructure/rendering/channelLayer/channelLayer"
import { ChannelsLayerLayout } from "@/plotComponent/infrastructure/rendering/channelsLayer/channelsLayerLayout"

export class ChannelsLayer extends RenderLayer<ChannelsLayerLayout> {
    private channels: Map<string, ChannelLayer> = new Map()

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

    _updatePosition(positionData: Point2D): void {
        this.layoutDesign.updatePosData(positionData)
        this._updateChannels()
    }

    _updateSize(sizeData: SizeData): void {
        this.layoutDesign.updateSizeData(sizeData)
        this._updateChannels()
    }

    addChannels(labels: string[]) {
        for (const label of labels) {
            this.addChannelLayer(label)
        }
        this._updateChannels()
        this._needsRendering = true
    }

    removeChannel(label: string) {
        if (!this.removeChannelLayer(label)) return
        this._updateChannels()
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

    private _updateChannels() {
        const channels = Array.from(this.channels.values())
        channels.map((channel) => channel.setDownLabelsEnabled(false))
        channels.map((channel, i) => {
            const sizeData = this.layoutDesign.buildChannelSize(this.VisibleChannels)
            channel.updateSize(sizeData)
            const posData = this.layoutDesign.buildChannelPos(i, this.VisibleChannels)
            channel.updatePosition(posData)
            if (i === channels.length - 1) {
                channel.setDownLabelsEnabled(true)
            }
        })
    }

    protected _destroy(): void {

    }
}
