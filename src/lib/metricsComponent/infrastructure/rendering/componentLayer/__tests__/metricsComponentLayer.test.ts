// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MetricsSeriesIds } from '@/metricsComponent/domain/types/metricsSeries'
import { MetricsChartLayer } from '@/metricsComponent/infrastructure/rendering/chartLayer/metricsChartLayer'
import type { MetricsChartRenderStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartRenderStyle'
import { MetricsComponentLayer } from '@/metricsComponent/infrastructure/rendering/componentLayer/metricsComponentLayer'

function buildStyle(title: string, id: string): MetricsChartRenderStyle {
    return {
        title,
        windowMs: 60_000,
        series: [
            {
                id,
                label: 'Signal',
                color: '#34d399',
                unit: 'ms',
                precision: 1,
            },
        ],
    }
}

function buildLayer(): MetricsComponentLayer {
    return new MetricsComponentLayer(
        buildStyle('FPS', MetricsSeriesIds.refreshRate),
        buildStyle('Time (ms)', MetricsSeriesIds.frameTime),
    )
}

describe('MetricsComponentLayer update paths', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('routes MetricsChartsState to the multi-series chart path', () => {
        const layer = buildLayer()
        const updateChartSeries = vi.spyOn(MetricsChartLayer.prototype, 'updateChartSeries')
        const fps = {
            minValue: 0,
            maxValue: 60,
            series: [
                {
                    id: MetricsSeriesIds.refreshRate,
                    currentValue: 60,
                    points: [{ x: 0, y: 60 }],
                },
            ],
        }
        const time = {
            minValue: 0,
            maxValue: 20,
            series: [
                {
                    id: MetricsSeriesIds.frameTime,
                    currentValue: 16.9,
                    points: [{ x: 0, y: 16.9 }],
                },
            ],
        }

        layer.updateCharts({ fps, time })

        expect(updateChartSeries).toHaveBeenCalledTimes(2)
        expect(updateChartSeries).toHaveBeenNthCalledWith(1, fps)
        expect(updateChartSeries).toHaveBeenNthCalledWith(2, time)
    })

    it('keeps the temporary MetricsPoints path working', () => {
        const layer = buildLayer()
        const updatePointsData = vi.spyOn(MetricsChartLayer.prototype, 'updatePointsData')

        layer.updateCharts({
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
        expect(updatePointsData).toHaveBeenNthCalledWith(1, {
            points: [{ x: 0, y: 60 }],
            minValue: 0,
            maxValue: 60,
            currentValue: 60,
        })
        expect(updatePointsData).toHaveBeenNthCalledWith(2, {
            points: [{ x: 0, y: 5 }],
            minValue: 0,
            maxValue: 5,
            currentValue: 5,
        })
    })
})
