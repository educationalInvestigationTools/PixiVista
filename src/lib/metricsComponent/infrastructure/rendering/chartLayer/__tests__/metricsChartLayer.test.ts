// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SizeData } from '@/core/types/sizeData'
import { GridLayer } from '@/infrastructure/rendering/gridLayer/gridLayer'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import {
    MetricsSeriesIds,
    type MetricsChartPoints,
} from '@/metricsComponent/domain/types/metricsSeries'
import { LegendLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayer'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import type { MetricsChartRenderStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartRenderStyle'
import { LineMonitorLayer } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayer'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'

class FakeMeasurement implements FontSizeMeasurementPort {
    measure(text: string, fontSize: number): SizeData {
        return {
            width: text.length * fontSize * 0.6,
            height: fontSize * 1.2,
        }
    }
}

function buildFpsStyle(): MetricsChartRenderStyle {
    return {
        title: 'FPS',
        windowMs: 60_000,
        series: [
            {
                id: MetricsSeriesIds.refreshRate,
                label: 'Raw',
                color: '#34d399',
                unit: 'FPS',
                precision: 1,
                lineWidth: 1.8,
                lineOpacity: 0.9,
            },
            {
                id: MetricsSeriesIds.averageRefreshRate,
                label: 'Average',
                color: '#38bdf8',
                unit: 'FPS',
                precision: 1,
                lineWidth: 2.4,
            },
        ],
    }
}

function buildTimeStyle(): MetricsChartRenderStyle {
    return {
        title: 'Time (ms)',
        windowMs: 60_000,
        series: [
            {
                id: MetricsSeriesIds.frameTime,
                label: 'Frame',
                color: '#f59e0b',
                unit: 'ms',
                precision: 1,
                lineWidth: 2.4,
            },
            {
                id: MetricsSeriesIds.cpuRenderTime,
                label: 'CPU',
                color: '#a78bfa',
                unit: 'ms',
                precision: 1,
                lineWidth: 2,
            },
            {
                id: MetricsSeriesIds.inputToSubmit,
                label: 'Input',
                color: '#f472b6',
                unit: 'ms',
                precision: 1,
                lineWidth: 2,
            },
        ],
    }
}

function buildFpsPoints(overrides: Partial<MetricsChartPoints> = {}): MetricsChartPoints {
    return {
        minValue: 0,
        maxValue: 60,
        series: [
            {
                id: MetricsSeriesIds.refreshRate,
                currentValue: 60,
                points: [
                    { x: 0, y: 0 },
                    { x: 0.5, y: 60 },
                ],
            },
            {
                id: MetricsSeriesIds.averageRefreshRate,
                currentValue: 30,
                points: [
                    { x: 0, y: 30 },
                    { x: 1, y: 30 },
                ],
            },
        ],
        ...overrides,
    }
}

function buildChart(style = buildFpsStyle(), size: SizeData = { width: 420, height: 140 }) {
    const layer = new MetricsChartLayer(style, new FakeMeasurement())
    layer.updateSize(size)
    const gridLayer = layer.Children[0] as GridLayer
    const lineMonitorLayer = layer.Children[1] as LineMonitorLayer
    const legendLayer = layer.Children[2] as LegendLayer
    return { layer, gridLayer, lineMonitorLayer, legendLayer }
}

function capturedSeries(
    lineMonitorLayer: LineMonitorLayer,
    updateChartSeries: () => void,
): readonly LineMonitorSeries[] {
    const spy = vi.spyOn(lineMonitorLayer, 'updateSeriesData')
    updateChartSeries()
    const series = spy.mock.calls[0]?.[0]
    expect(series).toBeDefined()
    spy.mockRestore()
    return series!
}

describe('MetricsChartLayer multi-series normalization', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('normalizes every series against the shared min/max', () => {
        const { layer, lineMonitorLayer } = buildChart()

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(buildFpsPoints())
        })

        expect(series).toHaveLength(2)
        expect(series[0]!.points).toEqual([
            { x: 0, y: 0 },
            { x: 0.5, y: 1 },
        ])
        expect(series[1]!.points).toEqual([
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
        ])
    })

    it('preserves the style color, width and opacity', () => {
        const { layer, lineMonitorLayer } = buildChart()

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(buildFpsPoints())
        })

        expect(series[0]).toMatchObject({
            id: MetricsSeriesIds.refreshRate,
            color: '#34d399',
            lineWidth: 1.8,
            lineOpacity: 0.9,
        })
        expect(series[1]).toMatchObject({
            id: MetricsSeriesIds.averageRefreshRate,
            color: '#38bdf8',
            lineWidth: 2.4,
        })
    })

    it('keeps null gaps as gaps', () => {
        const { layer, lineMonitorLayer } = buildChart()
        const points = buildFpsPoints({
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 30,
                    points: [{ x: 0, y: 30 }, null, { x: 1, y: 30 }],
                },
            ],
        })

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(points)
        })

        expect(series[0]!.points).toEqual([{ x: 0, y: 0.5 }, null, { x: 1, y: 0.5 }])
    })

    it('guards a flat range so no NaN reaches the line monitor', () => {
        const { layer, lineMonitorLayer } = buildChart()
        const points = buildFpsPoints({
            minValue: 10,
            maxValue: 10,
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 10,
                    points: [
                        { x: 0, y: 10 },
                        { x: 1, y: 10 },
                    ],
                },
            ],
        })

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(points)
        })

        expect(series[0]!.points).toEqual([
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
        ])
        series[0]!.points.forEach((point) => {
            if (point !== null) {
                expect(Number.isFinite(point.y)).toBe(true)
            }
        })
    })

    it('guards a non-finite range as well', () => {
        const { layer, lineMonitorLayer } = buildChart()
        const points = buildFpsPoints({
            minValue: Number.NaN,
            maxValue: Number.POSITIVE_INFINITY,
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 10,
                    points: [{ x: 0, y: 10 }],
                },
            ],
        })

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(points)
        })

        expect(series[0]!.points).toEqual([{ x: 0, y: 0.5 }])
    })

    it('turns non-finite points into gaps', () => {
        const { layer, lineMonitorLayer } = buildChart()
        const points = buildFpsPoints({
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 30,
                    points: [
                        { x: 0, y: 30 },
                        { x: Number.NaN, y: 30 },
                        { x: 1, y: Number.POSITIVE_INFINITY },
                    ],
                },
            ],
        })

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(points)
        })

        expect(series[0]!.points).toEqual([{ x: 0, y: 0.5 }, null, null])
    })

    it('ignores series that have no style', () => {
        const { layer, lineMonitorLayer } = buildChart()
        const points = buildFpsPoints({
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 30,
                    points: [{ x: 0, y: 30 }],
                },
                {
                    id: 'unknown',
                    currentValue: 10,
                    points: [{ x: 0, y: 10 }],
                },
            ],
        })

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updateChartSeries(points)
        })

        expect(series.map((entry) => entry.id)).toEqual([MetricsSeriesIds.refreshRate])
    })
})

describe('MetricsChartLayer legend values', () => {
    it('shows the formatted current value of each styled series', () => {
        const { layer, legendLayer } = buildChart()

        layer.updateChartSeries(buildFpsPoints())

        expect(legendLayer.layoutDesign.Items.map((item) => item.valueText)).toEqual([
            '60.0',
            '30.0',
        ])
    })

    it('shows an em dash for null or missing current values', () => {
        const { layer, legendLayer } = buildChart(buildTimeStyle())
        layer.updateChartSeries({
            minValue: 0,
            maxValue: 20,
            series: [
                {
                    id: MetricsSeriesIds.frameTime,
                    currentValue: 16.9,
                    points: [{ x: 0, y: 16.9 }],
                },
                {
                    id: MetricsSeriesIds.cpuRenderTime,
                    currentValue: null,
                    points: [{ x: 0, y: 0.6 }],
                },
            ],
        })

        expect(legendLayer.layoutDesign.Items.map((item) => item.valueText)).toEqual([
            '16.9',
            '—',
            '—',
        ])
    })

    it('updates values without reflowing the legend geometry', () => {
        const { layer, legendLayer } = buildChart()
        layer.updateChartSeries(buildFpsPoints())
        const beforeMode = legendLayer.layoutDesign.Mode
        const beforeExtraHeight = legendLayer.layoutDesign.ExtraHeight
        const beforeGeometry = legendLayer.layoutDesign.ItemGeometry.map((item) => ({ ...item }))

        layer.updateChartSeries(
            buildFpsPoints({
                series: [
                    {
                        id: MetricsSeriesIds.refreshRate,
                        currentValue: 59.8,
                        points: [{ x: 0, y: 59.8 }],
                    },
                    {
                        id: MetricsSeriesIds.averageRefreshRate,
                        currentValue: 58.2,
                        points: [{ x: 0, y: 58.2 }],
                    },
                ],
            }),
        )

        expect(legendLayer.layoutDesign.Mode).toBe(beforeMode)
        expect(legendLayer.layoutDesign.ExtraHeight).toBe(beforeExtraHeight)
        expect(legendLayer.layoutDesign.ItemGeometry).toEqual(beforeGeometry)
        expect(legendLayer.layoutDesign.Items.map((item) => item.valueText)).toEqual([
            '59.8',
            '58.2',
        ])
    })
})

describe('MetricsChartLayer legend fallback on resize', () => {
    it('switches to stacked rows and shrinks the plot by the measured height', () => {
        const { layer, legendLayer, lineMonitorLayer, gridLayer } = buildChart()
        const inlineMode = legendLayer.layoutDesign.Mode
        const inlineExtraHeight = layer.layoutDesign.legendExtraHeight
        const inlinePlotHeight = layer.layoutDesign.plotHeight

        layer.updateSize({ width: 250, height: 140 })

        expect(inlineMode).toBe('inline')
        expect(inlineExtraHeight).toBe(0)
        expect(legendLayer.layoutDesign.Mode).toBe('stacked')
        expect(layer.layoutDesign.legendExtraHeight).toBeGreaterThan(0)
        expect(layer.layoutDesign.plotHeight).toBeCloseTo(
            inlinePlotHeight - layer.layoutDesign.legendExtraHeight,
        )
        // The grid and the line monitor must follow the reduced plot area.
        expect(lineMonitorLayer.layoutDesign.height).toBeCloseTo(gridLayer.GridSizeData.height)
        expect(lineMonitorLayer.layoutDesign.width).toBeCloseTo(gridLayer.GridSizeData.width)
    })

    it('returns to inline when the panel grows again', () => {
        const { layer, legendLayer } = buildChart()
        layer.updateSize({ width: 250, height: 140 })
        expect(legendLayer.layoutDesign.Mode).toBe('stacked')

        layer.updateSize({ width: 420, height: 140 })

        expect(legendLayer.layoutDesign.Mode).toBe('inline')
        expect(layer.layoutDesign.legendExtraHeight).toBe(0)
    })
})

describe('MetricsChartLayer temporary single-series adapter', () => {
    it('maps the old FPS points to the Raw series and leaves Average empty', () => {
        const { layer, lineMonitorLayer, legendLayer } = buildChart()

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updatePointsData({
                points: [
                    { x: 0, y: 0 },
                    { x: 1, y: 60 },
                ],
                minValue: 0,
                maxValue: 60,
                currentValue: 60,
            })
        })

        expect(series).toHaveLength(2)
        expect(series[0]!.id).toBe(MetricsSeriesIds.refreshRate)
        expect(series[0]!.points).toEqual([
            { x: 0, y: 0 },
            { x: 1, y: 1 },
        ])
        expect(series[1]!.id).toBe(MetricsSeriesIds.averageRefreshRate)
        expect(series[1]!.points).toEqual([])
        expect(legendLayer.layoutDesign.Items.map((item) => item.valueText)).toEqual(['60.0', '—'])
    })

    it('maps the old render time points to the Frame series', () => {
        const { layer, lineMonitorLayer, legendLayer } = buildChart(buildTimeStyle())

        const series = capturedSeries(lineMonitorLayer, () => {
            layer.updatePointsData({
                points: [{ x: 0, y: 20 }],
                minValue: 0,
                maxValue: 20,
                currentValue: 20,
            })
        })

        expect(series.map((entry) => entry.id)).toEqual([
            MetricsSeriesIds.frameTime,
            MetricsSeriesIds.cpuRenderTime,
            MetricsSeriesIds.inputToSubmit,
        ])
        expect(series[1]!.points).toEqual([])
        expect(series[2]!.points).toEqual([])
        expect(legendLayer.layoutDesign.Items.map((item) => item.valueText)).toEqual([
            '20.0',
            '—',
            '—',
        ])
    })
})
