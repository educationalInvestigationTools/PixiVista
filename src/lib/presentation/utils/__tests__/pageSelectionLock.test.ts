// @vitest-environment happy-dom
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'vitest'
import {
    acquirePageSelectionLock,
    releasePageSelectionLock,
} from '../pageSelectionLock'

const WEBKIT_USER_SELECT = '-webkit-user-select'

let outstandingLocks = 0

function acquireLock() {
    acquirePageSelectionLock()
    outstandingLocks += 1
}

function releaseLock() {
    releasePageSelectionLock()
    outstandingLocks -= 1
}

function selectStartEvent(): Event {
    return new Event('selectstart', { bubbles: true, cancelable: true })
}

afterEach(() => {
    while (outstandingLocks > 0) {
        releasePageSelectionLock()
        outstandingLocks -= 1
    }
    document.body.style.userSelect = ''
    document.body.style.removeProperty(WEBKIT_USER_SELECT)
})

describe('pageSelectionLock', () => {
    it('keeps the page locked until every acquisition is released and restores the previous inline styles', () => {
        document.body.style.userSelect = 'text'
        document.body.style.setProperty(WEBKIT_USER_SELECT, 'text')

        acquireLock()
        acquireLock()
        assert.equal(document.body.style.userSelect, 'none')
        assert.equal(document.body.style.getPropertyValue(WEBKIT_USER_SELECT), 'none')
        assert.equal(window.dispatchEvent(selectStartEvent()), false)

        releaseLock()
        assert.equal(document.body.style.userSelect, 'none')
        assert.equal(document.body.style.getPropertyValue(WEBKIT_USER_SELECT), 'none')
        assert.equal(window.dispatchEvent(selectStartEvent()), false)

        releaseLock()
        assert.equal(document.body.style.userSelect, 'text')
        assert.equal(document.body.style.getPropertyValue(WEBKIT_USER_SELECT), 'text')
        assert.equal(window.dispatchEvent(selectStartEvent()), true)
    })

    it('removes the prefixed property when the body had no previous value', () => {
        acquireLock()
        assert.equal(document.body.style.getPropertyValue(WEBKIT_USER_SELECT), 'none')

        releaseLock()
        assert.equal(document.body.style.getPropertyValue(WEBKIT_USER_SELECT), '')
        assert.equal(document.body.getAttribute('style'), null)
    })

    it('throws when a release has no matching acquisition', () => {
        assert.throws(
            () => releasePageSelectionLock(),
            /requires a matching acquirePageSelectionLock/,
        )
        assert.equal(document.body.style.userSelect, '')
        assert.equal(window.dispatchEvent(selectStartEvent()), true)
    })
})
