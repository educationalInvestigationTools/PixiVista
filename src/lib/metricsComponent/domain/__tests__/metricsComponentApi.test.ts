// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MetricsComponentApi } from '@/metricsComponent/domain/metricsComponentApi'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'
import { LegendLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/legendLayer/legendLayer'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import { LineMonitorLayer } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayer'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'
import { EventMediator } from '@/utils/eventMediator'

const WINDOW_MS = 60_000

function buildApi() {
    return new MetricsComponentApi(new EventMediator(), WINDOW_MS)
}

function chartLayers(api: MetricsComponentApi): MetricsChartLayer[] {
    return api.Component.Children as MetricsChartLayer[]
}

function legendLayers(api: MetricsComponentApi): LegendLayer[] {
    return chartLayers(api).map((chart) => chart.Children[2] as LegendLayer)
}

function lineMonitorLayers(api: MetricsComponentApi): LineMonitorLayer[] {
    return chartLayers(api).map((chart) => chart.Children[1] as LineMonitorLayer)
}

function buildChartsState() {
    return {
        fps: {
            minValue: 0,
            maxValue: 60,
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 60,
                    points: [{ x: 0, y: 60 }],
                },
                {
                    id: MetricsSeriesIds.averageRefreshRate,
                    currentValue: 58,
                    points: [{ x: 0, y: 58 }],
                },
            ],
        },
        time: {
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
                    currentValue: 0.6,
                    points: [{ x: 0, y: 0.6 }],
                },
                {
                    id: MetricsSeriesIds.inputToSubmit,
                    currentValue: null,
                    points: [null],
                },
            ],
        },
    }
}

describe('MetricsComponentApi chart definitions', () => {
    it('defines the FPS plot with the raw and average series', () => {
        const api = buildApi()
        const [fpsLegend] = legendLayers(api)

        expect(fpsLegend!.layoutDesign.Title).toBe('FPS')
        expect(fpsLegend!.layoutDesign.Items.map((item) => item.label)).toEqual(['Raw', 'Average'])
        expect(fpsLegend!.layoutDesign.Items.map((item) => item.color)).toEqual([
            '#34d399',
            '#38bdf8',
        ])
    })

    it('defines the time plot with frame, CPU and input series', () => {
        const api = buildApi()
        const [, timeLegend] = legendLayers(api)

        expect(timeLegend!.layoutDesign.Title).toBe('Time (ms)')
        expect(timeLegend!.layoutDesign.Items.map((item) => item.label)).toEqual([
            'Frame',
            'CPU',
            'Input',
        ])
        expect(timeLegend!.layoutDesign.Items.map((item) => item.color)).toEqual([
            '#f59e0b',
            '#a78bfa',
            '#f472b6',
        ])
    })
})

describe('MetricsComponentApi multi-series updates', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('routes MetricsChartsState through the multi-series path', () => {
        const api = buildApi()
        const [fpsMonitor, timeMonitor] = lineMonitorLayers(api)
        const fpsSpy = vi.spyOn(fpsMonitor!, 'updateSeriesData')
        const timeSpy = vi.spyOn(timeMonitor!, 'updateSeriesData')

        api.updateCharts(buildChartsState())

        const fpsSeries = fpsSpy.mock.calls[0]![0] as readonly LineMonitorSeries[]
        const timeSeries = timeSpy.mock.calls[0]![0] as readonly LineMonitorSeries[]

        expect(fpsSeries).toHaveLength(2)
        expect(fpsSeries[0]).toMatchObject({
            id: MetricsSeriesIds.refreshRate,
            color: '#34d399',
            lineWidth: 1.8,
            lineOpacity: 0.9,
        })
        expect(fpsSeries[1]).toMatchObject({
            id: MetricsSeriesIds.averageRefreshRate,
            color: '#38bdf8',
            lineWidth: 2.4,
        })

        expect(timeSeries).toHaveLength(3)
        expect(timeSeries[0]).toMatchObject({
            id: MetricsSeriesIds.frameTime,
            color: '#f59e0b',
            lineWidth: 2.4,
        })
        expect(timeSeries[1]).toMatchObject({
            id: MetricsSeriesIds.cpuRenderTime,
            color: '#a78bfa',
            lineWidth: 2,
        })
        expect(timeSeries[2]).toMatchObject({
            id: MetricsSeriesIds.inputToSubmit,
            color: '#f472b6',
            lineWidth: 2,
        })
    })

    it('shows an em dash for the null input latency value', () => {
        const api = buildApi()
        const [, timeLegend] = legendLayers(api)

        api.updateCharts(buildChartsState())

        expect(timeLegend!.layoutDesign.Items[2]!.valueText).toBe('—')
    })

    it('keeps the temporary MetricsPoints overload compiling and working', () => {
        const api = buildApi()
        const updatePointsData = vi.spyOn(MetricsChartLayer.prototype, 'updatePointsData')

        api.updateCharts({
            refreshRatePointsData: {
                points: [{ x: 0, y: 60 }],
                minValue: 0,
                maxValue: 60,
                currentValue: 60,
            },
            renderTimePointsData: {
                points: [{ x: 0, y: 5 }],
                minValue: 0,
                maxValue: 5,
                currentValue: 5,
            },
        })

        expect(updatePointsData).toHaveBeenCalledTimes(2)
    })
})
