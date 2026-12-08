import { describe, expect, it } from 'vitest'
import {
    METRICS_CHART_MINIMUM_PLOT_HEIGHT,
    MetricsChartLayout,
} from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayout'

function buildLayout(width = 400, height = 125): MetricsChartLayout {
    const layout = new MetricsChartLayout()
    layout.updateSizeData({ width, height })
    return layout
}

describe('MetricsChartLayout legend height', () => {
    it('keeps the full plot height while the legend is inline', () => {
        const layout = buildLayout()

        expect(layout.legendExtraHeight).toBe(0)
        expect(layout.legendHeight).toBe(layout.titleHeight)
        expect(layout.plotY).toBeCloseTo(layout.panelPaddingTop + layout.titleHeight)
    })

    it('reduces the plot by exactly the measured legend height', () => {
        const layout = buildLayout()
        const initialPlotY = layout.plotY
        const initialPlotHeight = layout.plotHeight

        layout.setLegendExtraHeight(18)

        expect(layout.plotY).toBeCloseTo(initialPlotY + 18)
        expect(layout.plotHeight).toBeCloseTo(initialPlotHeight - 18)
        expect(layout.legendHeight).toBeCloseTo(layout.titleHeight + 18)
    })

    it('builds the legend box across the header plus the stacked rows', () => {
        const layout = buildLayout()
        layout.setLegendExtraHeight(18)

        expect(layout.buildLegendPoint2D()).toEqual({
            x: layout.plotX,
            y: layout.headerTop,
        })
        expect(layout.buildLegendSizeData()).toEqual({
            width: layout.plotWidth,
            height: layout.legendHeight,
        })
    })

    it('clamps a negative extra height to zero', () => {
        const layout = buildLayout()

        layout.setLegendExtraHeight(-10)

        expect(layout.legendExtraHeight).toBe(0)
        expect(layout.legendHeight).toBe(layout.titleHeight)
    })

    it('reserves the documented minimum plot height in the legend budget', () => {
        const layout = buildLayout()

        const expected =
            layout.height -
            layout.panelPaddingTop -
            layout.titleHeight -
            layout.panelPaddingBottom -
            METRICS_CHART_MINIMUM_PLOT_HEIGHT

        expect(layout.maxLegendExtraHeight).toBeCloseTo(expected)
        expect(layout.maxLegendExtraHeight).toBeGreaterThan(0)
    })

    it('never reports a negative legend budget on a tiny panel', () => {
        const layout = buildLayout(80, 30)

        expect(layout.maxLegendExtraHeight).toBe(0)
    })
})
