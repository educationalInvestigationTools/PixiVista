export type MetricsSeriesStyle = {
    id: string
    label: string
    color: string
    unit: string
    precision?: number
    lineWidth?: number
    lineOpacity?: number
}

export type MetricsChartStyle = {
    title: string
    series: readonly MetricsSeriesStyle[]
    windowMs: number
    // Legacy fields kept until the rendering workstream adopts series styles.
    unit: string
    lineColor: string
    fillColor: string
    gridColor: string
}
