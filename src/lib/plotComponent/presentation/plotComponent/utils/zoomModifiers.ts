export const MAC_PLATFORM_MODIFIER_LABEL = '⌘'
export const DEFAULT_PLATFORM_MODIFIER_LABEL = 'Ctrl'

const MAC_PLATFORM_PATTERN = /mac/i

export type NavigatorPlatformSource = {
    userAgentData?: { platform?: string }
    platform?: string
}

export function detectPlatform(
    navigatorPlatformSource: NavigatorPlatformSource = navigator,
): string | undefined {
    return navigatorPlatformSource.userAgentData?.platform ?? navigatorPlatformSource.platform
}

export function modifierLabelForPlatform(platform: string | undefined): string {
    return MAC_PLATFORM_PATTERN.test(platform ?? '')
        ? MAC_PLATFORM_MODIFIER_LABEL
        : DEFAULT_PLATFORM_MODIFIER_LABEL
}

export function isZoomWheelGesture(event: Pick<WheelEvent, 'ctrlKey' | 'metaKey'>): boolean {
    return event.ctrlKey || event.metaKey
}
