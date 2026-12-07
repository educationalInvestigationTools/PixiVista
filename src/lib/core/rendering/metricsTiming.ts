/**
 * Pure timing helpers used by the render tick. Kept free of Pixi and DOM so
 * the metrics computations can be unit-tested.
 */

/** EMA weight applied to each new instantaneous refresh-rate sample. */
export const DEFAULT_REFRESH_RATE_EMA_ALPHA = 0.1

/**
 * Converts a ticker frame time into an instantaneous refresh rate.
 * A zero or negative frame time has no meaningful rate, so it maps to 0.
 */
export function frameTimeToRefreshRateFps(frameTimeMs: number): number {
    return frameTimeMs > 0 ? 1000 / frameTimeMs : 0
}

/**
 * Advances the smoothed refresh rate by one sample. The first valid sample
 * seeds the average; invalid values (zero, negative, NaN, infinite) leave the
 * current average untouched so idle ticks do not drag it down.
 */
export function nextAverageRefreshRateFps(
    currentAverageFps: number | null,
    refreshRateFps: number,
    alpha: number = DEFAULT_REFRESH_RATE_EMA_ALPHA,
): number | null {
    if (!Number.isFinite(refreshRateFps) || refreshRateFps <= 0) {
        return currentAverageFps
    }
    if (currentAverageFps === null || !Number.isFinite(currentAverageFps)) {
        return refreshRateFps
    }
    return currentAverageFps + alpha * (refreshRateFps - currentAverageFps)
}

/**
 * Milliseconds elapsed since a recorded input timestamp, or null when no
 * timestamp is pending. Clamped at 0 so a clock read that lands before the
 * recorded timestamp never publishes a negative latency.
 */
export function elapsedMsSince(startMs: number | null, endMs: number): number | null {
    if (startMs === null) {
        return null
    }
    return Math.max(0, endMs - startMs)
}
