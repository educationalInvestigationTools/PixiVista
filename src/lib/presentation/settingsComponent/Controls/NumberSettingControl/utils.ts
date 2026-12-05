const VALUE_PRECISION = 1000000

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value))
}

export function roundToPrecision(value: number, precision = VALUE_PRECISION): number {
    return Math.round(value * precision) / precision
}

export function computeStepSize(min: number, max: number): number {
    const range = max - min
    if (range === 0) return 0

    const step = range / 100
    return step === 0 ? 1 : step
}

export function snapToStep(value: number, min: number, max: number, step: number): number {
    if (step === 0) return min

    const snapped = min + Math.round((value - min) / step) * step
    return clamp(roundToPrecision(snapped), min, max)
}
