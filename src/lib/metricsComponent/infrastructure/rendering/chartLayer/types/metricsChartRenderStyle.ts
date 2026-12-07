import type { MetricsChartStyle } from '@/metricsComponent/infrastructure/rendering/chartLayer/types/metricsChartStyle'

/**
 * The chart style the rendering layers actually consume.
 *
 * The shared contract file (`metricsChartStyle.ts`) still declares the legacy
 * single-series fields (`unit`, `lineColor`, `fillColor`, `gridColor`) so the
 * other workstream keeps compiling. The rendering layer has stopped using
 * them; once the integrator removes them from the shared file this alias can
 * be replaced by `MetricsChartStyle` directly.
 */
export type MetricsChartRenderStyle = Pick<MetricsChartStyle, 'title' | 'series' | 'windowMs'>
