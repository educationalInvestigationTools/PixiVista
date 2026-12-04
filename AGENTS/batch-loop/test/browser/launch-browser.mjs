#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HOME = process.env.HOME ?? ''
const NPX_ROOT = path.join(HOME, '.npm', '_npx')
const HARNESS_ENTRY = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    'harness',
    'index.html',
)
const CHROMIUM_CANDIDATES = [
    path.join(HOME, '.local/bin/chromium-taste'),
    process.env.CHROME_PATH && path.resolve(process.env.CHROME_PATH),
    path.join(HOME, '.cache/ms-playwright/chromium-1148/chrome-linux/chrome'),
].filter(Boolean)

function firstExisting(candidates) {
    return candidates.find((candidate) => existsSync(candidate))
}

function versionRank(directory) {
    try {
        const { version } = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'))
        return version.startsWith('1.49.') ? 0 : 1
    } catch {
        return 2
    }
}

function findPlaywrightCore() {
    const explicit = process.env.PLAYWRIGHT_CORE_PATH
    if (explicit) {
        const resolved = path.resolve(explicit)
        if (existsSync(path.join(resolved, 'package.json'))) {
            return resolved
        }
    }

    const candidates = []
    if (existsSync(NPX_ROOT)) {
        for (const entry of readdirSync(NPX_ROOT)) {
            const candidate = path.join(NPX_ROOT, entry, 'node_modules', 'playwright-core')
            if (existsSync(path.join(candidate, 'package.json'))) {
                candidates.push(candidate)
            }
        }
    }

    candidates.sort((a, b) => versionRank(a) - versionRank(b))

    const preferred = path.join(NPX_ROOT, 'bbb8a2c4738e2b0c', 'node_modules', 'playwright-core')
    if (existsSync(path.join(preferred, 'package.json'))) {
        return preferred
    }

    return candidates[0]
}

function loadPlaywrightCore() {
    if (!playwrightCorePath) {
        throw new Error(
            [
                'Cannot find a cached playwright-core under ~/.npm/_npx.',
                'Do not run "npx playwright install"; this machine is offline.',
                'Report this as a blocker.',
            ].join(' '),
        )
    }

    const require = createRequire(path.join(playwrightCorePath, 'package.json'))
    return require(path.join(playwrightCorePath, 'index.js'))
}

export const chromiumPath = firstExisting(CHROMIUM_CANDIDATES)

export const playwrightCorePath = findPlaywrightCore()

export async function launchChromium(options = {}) {
    if (!chromiumPath) {
        throw new Error(
            [
                'Cannot find the installed Chromium.',
                'Checked ~/.local/bin/chromium-taste, $CHROME_PATH and ~/.cache/ms-playwright/chromium-1148.',
                'Do not install a browser; report this as a blocker.',
            ].join(' '),
        )
    }

    const { args = [], env = {}, ...rest } = options
    const { chromium } = loadPlaywrightCore()

    return chromium.launch({
        headless: true,
        executablePath: chromiumPath,
        args: ['--no-sandbox', '--enable-unsafe-swiftshader', ...args],
        env: { ...process.env, ...env, TMPDIR: '/tmp' },
        ...rest,
    })
}

export function buildHarnessUrl(baseUrl, options = {}) {
    const { mount, params = {}, vars = {} } = options
    const relative = path.relative(process.cwd(), HARNESS_ENTRY)

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error(
            'The harness must be served from the project root. Use the project harness URL instead.',
        )
    }

    const base = String(baseUrl)
    const url = new URL(relative.split(path.sep).join('/'), base.endsWith('/') ? base : `${base}/`)

    if (mount) url.searchParams.set('mount', mount)
    if (Object.keys(params).length) url.searchParams.set('params', JSON.stringify(params))
    if (Object.keys(vars).length) url.searchParams.set('vars', JSON.stringify(vars))

    return url.href
}

const USAGE = `Usage:
  node launch-browser.mjs
      Preflight: launch Chromium, render a test page, close.
  node launch-browser.mjs <url> [screenshot.png]
      Open a loopback URL and print status, title and canvas count.
      Optionally save a full-page screenshot.`

async function runCLI(argv) {
    if (argv.includes('--help') || argv.includes('-h')) {
        console.log(USAGE)
        return
    }

    const [url, screenshot] = argv
    const browser = await launchChromium()

    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
        const errors = []
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text())
        })
        page.on('pageerror', (error) => errors.push(error.message))

        if (!url) {
            await page.setContent('<h1>ok</h1>')
            console.log(`chromium ${browser.version()} ok: ${await page.textContent('h1')}`)
            return
        }

        const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
        const title = await page.title()
        const canvases = await page.locator('canvas').count()
        const status = response?.status() ?? 'no-response'
        console.log(`status=${status} title=${JSON.stringify(title)} canvases=${canvases}`)

        if (screenshot) {
            mkdirSync(path.dirname(path.resolve(screenshot)), { recursive: true })
            await page.screenshot({ path: screenshot, fullPage: true })
            console.log(`screenshot=${path.resolve(screenshot)}`)
        }

        for (const error of errors) {
            console.log(`console-error: ${error}`)
        }
    } finally {
        await browser.close()
    }
}

const entry = process.argv[1]
if (entry && path.resolve(entry) === fileURLToPath(import.meta.url)) {
    runCLI(process.argv.slice(2)).catch((error) => {
        console.error(`browser helper failed: ${error.message}`)
        process.exitCode = 1
    })
}
