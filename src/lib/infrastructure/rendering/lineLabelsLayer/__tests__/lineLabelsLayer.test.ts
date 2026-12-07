// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { LabelLayer } from '@/infrastructure/rendering/labelLayer/labelLayer'
import { LineLabelsLayer } from '@/infrastructure/rendering/lineLabelsLayer/lineLabelsLayer'
import type { LineLayerDescription } from '@/infrastructure/rendering/lineLabelsLayer/types/lineLayerDescription'

function buildDescription(count: number): LineLayerDescription {
    const positionsNormalized: number[] = []
    for (let i = 0; i < count; i++) {
        positionsNormalized.push(i / (count - 1))
    }
    return {
        positionsNormalized,
        orientation: 'vertical',
        alignmentCallback: (index: number, length: number) => {
            if (index === 0) return 'left'
            if (index === length - 1) return 'right'
            return 'center'
        },
    }
}

function labelContainerCount(layer: LineLabelsLayer): number {
    // The layer container holds its own Graphics plus one container per label.
    return layer.container.children.length - 1
}

describe('LineLabelsLayer label reuse', () => {
    it('reuses existing labels when the division count grows', () => {
        const layer = new LineLabelsLayer(buildDescription(3))
        const originalLabels = [...layer.labels]

        const changed = layer.updateDescription(buildDescription(5))

        expect(changed).toBe(true)
        expect(layer.labels).toHaveLength(5)
        originalLabels.forEach((label, index) => {
            expect(layer.labels[index]).toBe(label)
        })
        expect(labelContainerCount(layer)).toBe(5)
        expect(layer.labels[4]).toBeInstanceOf(LabelLayer)
    })

    it('only destroys the extra labels when the division count shrinks', () => {
        const layer = new LineLabelsLayer(buildDescription(5))
        const firstLabels = layer.labels.slice(0, 3)

        const changed = layer.updateDescription(buildDescription(3))

        expect(changed).toBe(true)
        expect(layer.labels).toHaveLength(3)
        firstLabels.forEach((label, index) => {
            expect(layer.labels[index]).toBe(label)
        })
        expect(labelContainerCount(layer)).toBe(3)
    })

    it('does not recreate labels when the description keeps the same divisions', () => {
        const layer = new LineLabelsLayer(buildDescription(4))
        const originalLabels = layer.labels
        layer.updateLabelsText(['a', 'b', 'c', 'd'])

        const changed = layer.updateDescription(buildDescription(4))

        expect(changed).toBe(false)
        expect(layer.labels).toBe(originalLabels)
    })

    it('updates the end label alignments when the division count changes', () => {
        const layer = new LineLabelsLayer(buildDescription(3))
        expect(layer.labels.map((label) => label.TextAlignment)).toEqual([
            'left',
            'center',
            'right',
        ])

        layer.updateDescription(buildDescription(5))

        expect(layer.labels.map((label) => label.TextAlignment)).toEqual([
            'left',
            'center',
            'center',
            'center',
            'right',
        ])
    })

    it('updates label texts without replacing the label instances', () => {
        const layer = new LineLabelsLayer(buildDescription(3))
        const originalLabels = [...layer.labels]

        layer.updateLabelsText(['0.00', '5.00', '10.00'])
        layer.updateLabelsText(['1.00', '6.00', '11.00'])

        expect(layer.labels).toEqual(originalLabels)
        expect(layer.labels.map((label) => label.Text)).toEqual(['1.00', '6.00', '11.00'])
    })

    it('rejects a text count that does not match the label count', () => {
        const layer = new LineLabelsLayer(buildDescription(3))

        expect(() => layer.updateLabelsText(['a', 'b'])).toThrow(/Expected 3 label texts/)
    })
})
