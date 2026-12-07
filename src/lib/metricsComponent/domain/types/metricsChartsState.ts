import type { MetricsChartPoints } from '@/metricsComponent/domain/types/metricsSeries'

/**
 * The two metrics plots. The FPS plot shares one axis range across its
 * series; the time plot shares another range across its series.
 */
export type MetricsChartsState = {
    fps: MetricsChartPoints
    time: MetricsChartPoints
}
