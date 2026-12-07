// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import type { MetricsChartStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartStyle'
import { MetricsComponentLayer } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayer'
import { LineMonitorLayer } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/lineMonitorLayer'
import type { LineMonitorSeries } from '@/metricsComponent/infrastructure/rendering/lineMonitorLayer/types/lineMonitorSeries'

function buildStyle(
    title: string,
    series: { id: string; label: string; color: string; lineWidth: number }[],
): MetricsChartStyle {
    return {
        title,
        windowMs: 60_000,
        series: series.map((entry) => ({
            ...entry,
            unit: title === 'FPS' ? 'FPS' : 'ms',
            precision: 1,
        })),
    }
}

function buildLayer(): MetricsComponentLayer {
    return new MetricsComponentLayer(
        buildStyle('FPS', [
            {
                id: MetricsSeriesIds.refreshRate,
                label: 'Raw',
                color: '#34d399',
                lineWidth: 1.8,
            },
            {
                id: MetricsSeriesIds.averageRefreshRate,
                label: 'Average',
                color: '#38bdf8',
                lineWidth: 2.4,
            },
        ]),
        buildStyle('Time (ms)', [
            {
                id: MetricsSeriesIds.frameTime,
                label: 'Frame',
                color: '#f59e0b',
                lineWidth: 2.4,
            },
            {
                id: MetricsSeriesIds.cpuRenderTime,
                label: 'CPU',
                color: '#a78bfa',
                lineWidth: 2,
            },
            {
                id: MetricsSeriesIds.inputToSubmit,
                label: 'Input',
                color: '#f472b6',
                lineWidth: 2,
            },
        ]),
    )
}

function lineMonitorLayers(layer: MetricsComponentLayer): LineMonitorLayer[] {
    return layer.Children.map(
        (chart) => (chart as MetricsChartLayer).Children[1] as LineMonitorLayer,
    )
}

describe('MetricsComponentLayer update paths', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('routes both plots of a full charts state to their chart layers', () => {
        const layer = buildLayer()
        const [fpsMonitor, timeMonitor] = lineMonitorLayers(layer)
        const fpsSpy = vi.spyOn(fpsMonitor!, 'updateSeriesData')
        const timeSpy = vi.spyOn(timeMonitor!, 'updateSeriesData')

        layer.updateCharts({
            fps: {
                minValue: 0,
                maxValue: 60,
                series: [
                    {
                        id: MetricsSeriesIds.refreshRate,
                        currentValue: 60,
                        points: [
                            { x: 0, y: 30 },
                            { x: 1, y: 60 },
                        ],
                    },
                    {
                        id: MetricsSeriesIds.averageRefreshRate,
                        currentValue: 58,
                        points: [{ x: 1, y: 58 }],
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
                        points: [{ x: 1, y: 16.9 }],
                    },
                    {
                        id: MetricsSeriesIds.cpuRenderTime,
                        currentValue: 0.6,
                        points: [{ x: 1, y: 0.6 }],
                    },
                    {
                        id: MetricsSeriesIds.inputToSubmit,
                        currentValue: null,
                        points: [null, { x: 1, y: 4 }],
                    },
                ],
            },
        })

        const fpsSeries = fpsSpy.mock.calls[0]![0] as readonly LineMonitorSeries[]
        const timeSeries = timeSpy.mock.calls[0]![0] as readonly LineMonitorSeries[]

        expect(fpsSeries.map((series) => series.id)).toEqual([
            MetricsSeriesIds.refreshRate,
            MetricsSeriesIds.averageRefreshRate,
        ])
        expect(fpsSeries[0]!.points).toEqual([
            { x: 0, y: 0.5 },
            { x: 1, y: 1 },
        ])
        expect(fpsSeries[1]!.points).toEqual([{ x: 1, y: 58 / 60 }])

        expect(timeSeries.map((series) => series.id)).toEqual([
            MetricsSeriesIds.frameTime,
            MetricsSeriesIds.cpuRenderTime,
            MetricsSeriesIds.inputToSubmit,
        ])
        expect(timeSeries[0]!.points).toEqual([{ x: 1, y: 16.9 / 20 }])
        expect(timeSeries[1]!.points).toEqual([{ x: 1, y: 0.6 / 20 }])
        expect(timeSeries[2]!.points).toEqual([null, { x: 1, y: 4 / 20 }])
    })
})
