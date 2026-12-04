const params = new URLSearchParams(location.search)
const root = document.querySelector('#harness-root')
const events = []
const state = { ready: false, events, result: null, error: null }

window.__harness = state

function readJSON(name, fallback) {
    const value = params.get(name)
    if (!value) return fallback
    return JSON.parse(value)
}

function toSerializable(value) {
    try {
        if (typeof structuredClone === 'function') return structuredClone(value)
        return JSON.parse(JSON.stringify(value))
    } catch {
        return String(value)
    }
}

function recordEvent(name, ...args) {
    events.push({ name, args: args.map(toSerializable) })
}

async function run() {
    const mountUrl = params.get('mount')
    if (!mountUrl) throw new Error('Missing ?mount=<browser-ready ES module>')

    const mountParams = readJSON('params', {})
    const vars = readJSON('vars', {})

    for (const [name, value] of Object.entries(vars)) {
        document.documentElement.style.setProperty(name, value)
    }

    // The Vite hint is harmless outside Vite; the mount module is loaded at runtime.
    const module = await import(/* @vite-ignore */ mountUrl)
    const mount = module.mount ?? module.default

    if (typeof mount !== 'function') {
        throw new Error('The mount module must export mount({ root, params, recordEvent })')
    }

    const result = await mount({ root, params: mountParams, query: params, recordEvent })
    state.result = result ?? null
    state.ready = true
}

run().catch((error) => {
    state.error = error?.stack ?? String(error)
    root.textContent = `Harness failed: ${error?.message ?? error}`
    console.error(error)
})
