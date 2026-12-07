/**
 * One rendered legend entry. The chart layer formats the numeric value
 * (including the em dash for a gap) before handing it to the legend.
 */
export type LegendItem = {
    id: string
    label: string
    color: string
    valueText: string
}
