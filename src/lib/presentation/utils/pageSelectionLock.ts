const SELECT_START_EVENT = 'selectstart'
const WEBKIT_USER_SELECT_PROPERTY = '-webkit-user-select'

let lockCount = 0
let previousBodyUserSelect = ''
let previousBodyWebkitUserSelect = ''

function preventNativeSelection(event: Event) {
    event.preventDefault()
}

function lockPageSelection() {
    previousBodyUserSelect = document.body.style.userSelect
    previousBodyWebkitUserSelect = document.body.style.getPropertyValue(WEBKIT_USER_SELECT_PROPERTY)
    document.body.style.userSelect = 'none'
    document.body.style.setProperty(WEBKIT_USER_SELECT_PROPERTY, 'none')
    window.addEventListener(SELECT_START_EVENT, preventNativeSelection, true)
}

function unlockPageSelection() {
    document.body.style.userSelect = previousBodyUserSelect
    if (previousBodyWebkitUserSelect === '') {
        document.body.style.removeProperty(WEBKIT_USER_SELECT_PROPERTY)
    } else {
        document.body.style.setProperty(WEBKIT_USER_SELECT_PROPERTY, previousBodyWebkitUserSelect)
    }
    window.removeEventListener(SELECT_START_EVENT, preventNativeSelection, true)
}

export function acquirePageSelectionLock() {
    if (lockCount === 0) lockPageSelection()
    lockCount += 1
}

export function releasePageSelectionLock() {
    if (lockCount === 0) {
        throw new Error('releasePageSelectionLock() requires a matching acquirePageSelectionLock()')
    }

    lockCount -= 1

    if (lockCount === 0) unlockPageSelection()
}
