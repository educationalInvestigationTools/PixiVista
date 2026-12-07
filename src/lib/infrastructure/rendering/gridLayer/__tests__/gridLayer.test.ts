// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { GridLayer } from '@/infrastructure/rendering/gridLayer/gridLayer'
import type { LineLabelsLayer } from '@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayer'

function buildGridWithLeftLabels(): GridLayer {
    const gridLayer = new GridLayer()
    gridLayer.addLabelSide('left', (normalized) => normalized.toFixed(2))
    return gridLayer
}

function lineLabelLayers(gridLayer: GridLayer): LineLabelsLayer[] {
    return gridLayer.Children as LineLabelsLayer[]
}

// Left/right labels are laid out along the y axis, so their count follows the
// horizontal divisions derived from the grid height.
function expectedLeftDivisions(height: number): number {
    return Math.max(2, Math.floor(height / 40))
}

// Down/up labels are laid out along the x axis, so their count follows the
// vertical divisions derived from the grid width.
function expectedDownDivisions(width: number): number {
    return Math.max(2, Math.floor(width / 50))
}

describe('GridLayer label reuse', () => {
    it('creates one label per division plus one on the configured side', () => {
        const gridLayer = buildGridWithLeftLabels()

        gridLayer.updateSize({ width: 1262, height: 100 })

        const divisions = expectedLeftDivisions(gridLayer.GridSizeData.height)
        const labels = lineLabelLayers(gridLayer)
        expect(labels).toHaveLength(1)
        expect(labels[0]!.labels).toHaveLength(divisions + 1)
    })

    it('reuses the label layer and its labels when the divisions do not change', () => {
        const gridLayer = buildGridWithLeftLabels()
        gridLayer.updateSize({ width: 1262, height: 100 })
        const firstLayer = lineLabelLayers(gridLayer)[0]!
        const firstLabels = [...firstLayer.labels]

        gridLayer.updateSize({ width: 1262, height: 90 })

        const secondLayer = lineLabelLayers(gridLayer)[0]!
        expect(secondLayer).toBe(firstLayer)
        expect(secondLayer.labels).toHaveLength(firstLabels.length)
        firstLabels.forEach((label, index) => {
            expect(secondLayer.labels[index]).toBe(label)
        })
    })

    it('keeps the label layer and adjusts its labels in place when the divisions change', () => {
        const gridLayer = buildGridWithLeftLabels()
        gridLayer.updateSize({ width: 1262, height: 100 })
        const shortLayer = lineLabelLayers(gridLayer)[0]!
        const shortLabelCount = shortLayer.labels.length
        const firstLabel = shortLayer.labels[0]!

        gridLayer.updateSize({ width: 1262, height: 200 })

        const tallLayer = lineLabelLayers(gridLayer)[0]!
        expect(tallLayer).toBe(shortLayer)
        expect(tallLayer.labels.length).toBeGreaterThan(shortLabelCount)
        expect(tallLayer.labels.length).toBe(
            expectedLeftDivisions(gridLayer.GridSizeData.height) + 1,
        )
        expect(tallLayer.labels[0]).toBe(firstLabel)
    })

    it('adds and removes a side without recreating the other sides', () => {
        const gridLayer = buildGridWithLeftLabels()
        gridLayer.addLabelSide('down', (normalized) => normalized.toFixed(2))
        gridLayer.updateSize({ width: 1262, height: 200 })
        const leftLayer = lineLabelLayers(gridLayer)[0]!

        expect(lineLabelLayers(gridLayer)).toHaveLength(2)
        const downLayer = lineLabelLayers(gridLayer)[1]!
        expect(downLayer.labels).toHaveLength(
            expectedDownDivisions(gridLayer.GridSizeData.width) + 1,
        )

        gridLayer.removeLabelSide('down')
        gridLayer.updateSize({ width: 1262, height: 200 })

        expect(lineLabelLayers(gridLayer)).toHaveLength(1)
        expect(lineLabelLayers(gridLayer)[0]).toBe(leftLayer)
    })

    it('refreshes the texts of a side whose divisions changed', () => {
        const gridLayer = buildGridWithLeftLabels()
        gridLayer.updateSize({ width: 1262, height: 100 })

        gridLayer.updateSize({ width: 1262, height: 200 })

        const labels = lineLabelLayers(gridLayer)[0]!.labels
        expect(labels).toHaveLength(expectedLeftDivisions(gridLayer.GridSizeData.height) + 1)
        expect(labels[0]!.Text).toBe('0.00')
        expect(labels[labels.length - 1]!.Text).toBe('1.00')
        expect(labels[2]!.Text).toBe('0.40')
    })
})
