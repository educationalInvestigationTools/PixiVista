const TEXT_INPUT_SELECTOR = 'input, textarea, [contenteditable="true"]'
const INTERACTIVE_SELECTOR = 'button, a, select, [role="button"]'

export function isTextSelectionTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false
    if (target.closest(TEXT_INPUT_SELECTOR)) return true
    if (target.closest(INTERACTIVE_SELECTOR)) return false

    return Array.from(target.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()),
    )
}
