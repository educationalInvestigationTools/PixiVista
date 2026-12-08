import { CanvasTextMetrics, TextStyle } from 'pixi.js'
import type { TextAlignments } from '@/infrastructure/rendering/labelLayer/types/types.ts'
import type { SizeData } from '@/core/types/sizeData'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { themeManager } from '@/infrastructure/themes/themeManager'

const LABEL_FONT_WEIGHT = 'bold'
const DEFAULT_MEASUREMENT_CACHE_LIMIT = 4096

export class MeasureText implements FontSizeMeasurementPort {
    private textStyleByFontSizeAndAlignment = new Map<string, TextStyle>()
    resolveTextStyle(fontSize: number, textAlignment: TextAlignments): TextStyle {
        const cacheKey = `${fontSize}-${textAlignment}`
        const cachedStyle = this.textStyleByFontSizeAndAlignment.get(cacheKey)
        const currentTheme = themeManager.colors
        if (cachedStyle !== undefined) {
            cachedStyle['fill'] = currentTheme.textPrimary
            return cachedStyle
        }
        const textStyle = new TextStyle({
            fontSize,
            fontWeight: LABEL_FONT_WEIGHT,
            fill: currentTheme.textPrimary,
            align: textAlignment,
        })
        this.textStyleByFontSizeAndAlignment.set(cacheKey, textStyle)
        return textStyle
    }

    measure(text: string, fontSize: number, alignment: TextAlignments): SizeData {
        const measuredText = CanvasTextMetrics.measureText(
            text,
            this.resolveTextStyle(fontSize, alignment),
        )
        return { width: measuredText.width, height: measuredText.height }
    }
}

/**
 * Memoizes text measurements by text, reference font size and alignment.
 *
 * Text metrics only depend on those three values, so measurements survive
 * label recreation and repeated resizes. The cache is bounded: when it fills
 * up it is cleared, which is cheaper than tracking access order for the
 * handful of distinct labels a plot renders.
 */
export class CachedTextMeasurement implements FontSizeMeasurementPort {
    private readonly cache = new Map<string, SizeData>()

    constructor(
        private readonly measurementPort: FontSizeMeasurementPort,
        private readonly limit: number = DEFAULT_MEASUREMENT_CACHE_LIMIT,
    ) {
        if (!Number.isInteger(limit) || limit <= 0) {
            throw new Error(
                `CachedTextMeasurement requires a positive integer limit, received ${limit}`,
            )
        }
    }

    measure(text: string, fontSize: number, alignment: TextAlignments): SizeData {
        const cacheKey = `${fontSize}\u0000${alignment}\u0000${text}`
        const cached = this.cache.get(cacheKey)
        if (cached !== undefined) {
            return cached
        }

        const measured = this.measurementPort.measure(text, fontSize, alignment)
        if (this.cache.size >= this.limit) {
            this.cache.clear()
        }
        this.cache.set(cacheKey, measured)
        return measured
    }

    get cachedMeasurementCount(): number {
        return this.cache.size
    }

    clear(): void {
        this.cache.clear()
    }
}

// One style resolver for every label layer: styles are reused across labels
// with the same font size and alignment, and may be shared by Pixi texts.
export const sharedTextStyles = new MeasureText()

// One cache for every label layer: measurements are theme-independent and
// only depend on text, font size and alignment.
export const sharedTextMeasurement: FontSizeMeasurementPort = new CachedTextMeasurement(
    sharedTextStyles,
)
