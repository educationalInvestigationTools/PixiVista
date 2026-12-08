// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Graphics } from 'pixi.js'
import { LineMonitorLayer } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayer'

function buildLayer() {
    const layer = new LineMonitorLayer()
    layer.updateSize({ width: 100, height: 100 })
    const graphics = layer.container.children[0] as Graphics
    const spies = {
        moveTo: vi.spyOn(graphics, 'moveTo'),
        lineTo: vi.spyOn(graphics, 'lineTo'),
        stroke: vi.spyOn(graphics, 'stroke'),
        circle: vi.spyOn(graphics, 'circle'),
        fill: vi.spyOn(graphics, 'fill'),
    }
    return { layer, graphics, spies }
}

describe('LineMonitorLayer multi-series drawing', () => {
    beforeEach(() => {
        vi.restoreAllMocks()
    })

    it('draws nothing for empty series', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([])
        layer.Draw()

        expect(spies.moveTo).not.toHaveBeenCalled()
        expect(spies.lineTo).not.toHaveBeenCalled()
        expect(spies.stroke).not.toHaveBeenCalled()
        expect(spies.circle).not.toHaveBeenCalled()
        expect(spies.fill).not.toHaveBeenCalled()
    })

    it('draws only a dot for a one-point series', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'single',
                color: '#f59e0b',
                points: [{ x: 0.25, y: 0.5 }],
            },
        ])
        layer.Draw()

        expect(spies.moveTo).not.toHaveBeenCalled()
        expect(spies.lineTo).not.toHaveBeenCalled()
        expect(spies.stroke).not.toHaveBeenCalled()
        expect(spies.circle).toHaveBeenCalledTimes(1)
        expect(spies.circle).toHaveBeenCalledWith(25, 50, 2.5)
        expect(spies.fill).toHaveBeenCalledWith({ color: '#f59e0b', alpha: 1 })
    })

    it('strokes each series with its own color, width and opacity', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'raw',
                color: '#34d399',
                lineWidth: 1.8,
                lineOpacity: 0.9,
                points: [
                    { x: 0, y: 0 },
                    { x: 0.5, y: 0.5 },
                    { x: 1, y: 1 },
                ],
            },
            {
                id: 'average',
                color: '#38bdf8',
                lineWidth: 2.4,
                points: [
                    { x: 0, y: 1 },
                    { x: 1, y: 0 },
                ],
            },
        ])
        layer.Draw()

        expect(spies.moveTo).toHaveBeenCalledTimes(2)
        expect(spies.moveTo).toHaveBeenNthCalledWith(1, 0, 100)
        expect(spies.moveTo).toHaveBeenNthCalledWith(2, 0, 0)
        expect(spies.lineTo).toHaveBeenCalledTimes(3)
        expect(spies.stroke).toHaveBeenCalledTimes(2)
        expect(spies.stroke).toHaveBeenNthCalledWith(1, {
            color: '#34d399',
            width: 1.8,
            alpha: 0.9,
            cap: 'round',
            join: 'round',
        })
        expect(spies.stroke).toHaveBeenNthCalledWith(2, {
            color: '#38bdf8',
            width: 2.4,
            alpha: 1,
            cap: 'round',
            join: 'round',
        })
        expect(spies.circle).toHaveBeenCalledTimes(2)
        expect(spies.circle).toHaveBeenNthCalledWith(1, 100, 0, 2.5)
        expect(spies.circle).toHaveBeenNthCalledWith(2, 100, 100, 2.5)
    })

    it('never connects points across a gap', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'gapped',
                color: '#f472b6',
                points: [
                    { x: 0, y: 0 },
                    { x: 0.25, y: 0.25 },
                    null,
                    { x: 0.75, y: 0.75 },
                    { x: 1, y: 0.75 },
                ],
            },
        ])
        layer.Draw()

        expect(spies.moveTo).toHaveBeenCalledTimes(2)
        expect(spies.moveTo).toHaveBeenNthCalledWith(1, 0, 100)
        expect(spies.moveTo).toHaveBeenNthCalledWith(2, 75, 25)
        expect(spies.lineTo).toHaveBeenCalledTimes(2)
        expect(spies.lineTo).toHaveBeenNthCalledWith(1, 25, 75)
        expect(spies.lineTo).toHaveBeenNthCalledWith(2, 100, 25)
        // Two segments are stroked and only the latest point gets a dot.
        expect(spies.stroke).toHaveBeenCalledTimes(2)
        expect(spies.circle).toHaveBeenCalledTimes(1)
        expect(spies.circle).toHaveBeenCalledWith(100, 25, 2.5)
    })

    it('drops non-finite points and splits around them', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'non-finite',
                color: '#a78bfa',
                points: [
                    { x: 0, y: 0 },
                    { x: 0.1, y: 0.1 },
                    { x: Number.NaN, y: 0.5 },
                    { x: 0.3, y: 0.3 },
                    { x: 0.4, y: 0.4 },
                    { x: 0.5, y: Number.NaN },
                    { x: 0.7, y: 0.7 },
                    { x: 0.8, y: 0.8 },
                ],
            },
        ])
        layer.Draw()

        expect(spies.moveTo).toHaveBeenCalledTimes(3)
        expect(spies.lineTo).toHaveBeenCalledTimes(3)
        expect(spies.stroke).toHaveBeenCalledTimes(3)
        expect(spies.circle).toHaveBeenCalledTimes(1)
        expect(spies.circle).toHaveBeenCalledWith(80, 20, 2.5)
    })

    it('draws the endpoint at the latest non-null point of each series', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'a',
                color: '#34d399',
                points: [{ x: 0.1, y: 0.2 }, null],
            },
            {
                id: 'b',
                color: '#38bdf8',
                points: [
                    { x: 0.4, y: 0.6 },
                    { x: 0.8, y: 0.3 },
                ],
            },
        ])
        layer.Draw()

        expect(spies.circle).toHaveBeenCalledTimes(2)
        expect(spies.circle).toHaveBeenNthCalledWith(1, 10, 80, 2.5)
        expect(spies.circle).toHaveBeenNthCalledWith(2, 80, 70, 2.5)
    })

    it('does not fill the area under the lines', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'a',
                color: '#34d399',
                points: [
                    { x: 0, y: 0.2 },
                    { x: 1, y: 0.6 },
                ],
            },
        ])
        layer.Draw()

        // Only the endpoint dot fills; the polyline itself is a pure stroke.
        expect(spies.fill).toHaveBeenCalledTimes(1)
        expect(spies.fill).toHaveBeenCalledWith({ color: '#34d399', alpha: 1 })
    })

    it('keeps series independent when their points overlap', () => {
        const { layer, spies } = buildLayer()

        layer.updateSeriesData([
            {
                id: 'a',
                color: '#34d399',
                points: [
                    { x: 0, y: 0 },
                    { x: 0.5, y: 0.5 },
                ],
            },
            {
                id: 'b',
                color: '#38bdf8',
                points: [{ x: 1, y: 1 }],
            },
        ])
        layer.Draw()

        // The second series contributes a dot only; it must not extend the
        // first series line with an extra lineTo.
        expect(spies.moveTo).toHaveBeenCalledTimes(1)
        expect(spies.lineTo).toHaveBeenCalledTimes(1)
        expect(spies.circle).toHaveBeenCalledTimes(2)
    })
})
