import { CanvasTextMetrics, TextStyle } from 'pixi.js'
import type { TextAlignments } from '@/infrastructure/rendering/labelLayer/types/types.ts'
import type { SizeData } from '@/core/types/sizeData'
import type { FontSizeMeasurementPort } from '@/infrastructure/rendering/labelLayer/fontFitting/types'
import { themeManager } from '@/infrastructure/themes/themeManager'

const LABEL_FONT_WEIGHT = 'bold'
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
