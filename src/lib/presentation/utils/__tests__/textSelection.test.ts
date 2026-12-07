// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { isTextSelectionTarget } from '../textSelection'

function htmlElement(markup: string): HTMLElement {
    const container = document.createElement('div')
    container.innerHTML = markup
    const element = container.firstElementChild
    assert.ok(element instanceof HTMLElement)
    return element
}

describe('isTextSelectionTarget', () => {
    it('accepts elements with direct text', () => {
        assert.equal(isTextSelectionTarget(htmlElement('<span>Settings</span>')), true)
    })

    it('rejects empty containers', () => {
        assert.equal(isTextSelectionTarget(htmlElement('<div></div>')), false)
        assert.equal(isTextSelectionTarget(htmlElement('<canvas></canvas>')), false)
    })

    it('rejects containers whose text only lives in children', () => {
        assert.equal(isTextSelectionTarget(htmlElement('<div><span>Settings</span></div>')), false)
    })

    it('accepts text inputs and contenteditable elements', () => {
        assert.equal(isTextSelectionTarget(htmlElement('<input value="25">')), true)
        assert.equal(isTextSelectionTarget(htmlElement('<textarea>25</textarea>')), true)
        assert.equal(isTextSelectionTarget(htmlElement('<div contenteditable="true">25</div>')), true)
    })

    it('rejects buttons even when they contain text', () => {
        assert.equal(isTextSelectionTarget(htmlElement('<button>ON</button>')), false)
        assert.equal(isTextSelectionTarget(htmlElement('<div role="button">ON</div>')), false)
    })

    it('accepts text inside a wrapper when the text element is the target', () => {
        const wrapper = htmlElement('<div><span>Settings</span></div>')
        const text = wrapper.firstElementChild
        assert.ok(text)
        assert.equal(isTextSelectionTarget(text), true)
    })

    it('rejects non-elements', () => {
        assert.equal(isTextSelectionTarget(null), false)
        assert.equal(isTextSelectionTarget(new EventTarget()), false)
    })
})
