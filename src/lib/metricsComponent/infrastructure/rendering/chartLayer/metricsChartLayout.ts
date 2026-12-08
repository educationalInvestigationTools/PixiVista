import { LayoutDesign } from '@/core/rendering/layoutDesign'
import type { Point2D } from '@/core/types/point2D'
import type { SizeData } from '@/core/types/sizeData'

/**
 * Below this height a plot is no longer readable. The legend uses it as the
 * budget when deciding whether to shrink its item font before adding rows.
 */
export const METRICS_CHART_MINIMUM_PLOT_HEIGHT = 24

export class MetricsChartLayout extends LayoutDesign {
    private static readonly HEADER_TOP = 2

    private legendExtraHeightValue = 0

    get panelPaddingX() {
        return Math.max(8, this.width * 0.025)
    }

    get panelPaddingTop() {
        return Math.max(6, this.height * 0.05)
    }

    get panelPaddingBottom() {
        return Math.max(18, this.height * 0.14)
    }

    get titleHeight() {
        return Math.max(16, this.height * 0.16)
    }

    /**
     * Height added below the title row when the legend falls back to its own
     * rows. Zero in inline mode, so the plot keeps its full height.
     */
    get legendExtraHeight() {
        return this.legendExtraHeightValue
    }

    get legendHeight() {
        return this.titleHeight + this.legendExtraHeight
    }

    /**
     * Extra height the legend may consume without pushing the plot below the
     * documented minimum plot height.
     */
    get maxLegendExtraHeight() {
        const reservedHeight =
            this.panelPaddingTop +
            this.titleHeight +
            this.panelPaddingBottom +
            METRICS_CHART_MINIMUM_PLOT_HEIGHT
        return Math.max(0, this.height - reservedHeight)
    }

    get plotX() {
        return this.panelPaddingX
    }

    get plotY() {
        return this.panelPaddingTop + this.legendHeight
    }

    get plotWidth() {
        return Math.max(1, this.width - this.panelPaddingX * 2)
    }

    get plotHeight() {
        const plotBottom = this.height - this.panelPaddingBottom
        return Math.max(1, plotBottom - this.plotY)
    }

    get headerTop() {
        return MetricsChartLayout.HEADER_TOP
    }

    setLegendExtraHeight(extraHeight: number) {
        this.legendExtraHeightValue = Math.max(0, extraHeight)
    }

    public buildLegendPoint2D(): Point2D {
        return {
            x: this.plotX,
            y: this.headerTop,
        }
    }

    public buildLegendSizeData(): SizeData {
        return {
            width: this.plotWidth,
            height: this.legendHeight,
        }
    }

    public buildPlotSizeData(): SizeData {
        return {
            width: this.plotWidth,
            height: this.plotHeight,
        }
    }

    public buildPlotPoint2D(): Point2D {
        return {
            x: this.plotX,
            y: this.plotY,
        }
    }
}
