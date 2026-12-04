# Browser environment (this machine)

Verified on 2026-12-03 against the installed tools. This file is machine-specific; project-specific commands and mount modules live in each project.

## The only browser to use

- **Chromium 131.0.6778.33** at `~/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`.
- **Playwright 1.49.0** cached at `~/.npm/_npx/bbb8a2c4738e2b0c/node_modules/playwright-core`.
- Helper: [`launch-browser.mjs`](launch-browser.mjs). It resolves both paths, sets the required flags, and returns a Playwright `Browser`.

The helper prefers the paths above. If the Playwright cache is missing, it searches `~/.npm/_npx` for another cached `playwright-core`; it never installs one.

Firefox and geckodriver are out of scope for this agent. Do not use them for UI tests.

## Do not search or install

There is no system Chrome/Chromium: `which chromium` and `which google-chrome` are empty. `XDG_CACHE_HOME` points into the session profile, which has no browsers, so anything downloaded lands where the next run will not look. Playwright 1.49 also defaults to `chromium_headless_shell-1148`, which is not installed; its error banner suggests `npx playwright install`, but that is a network download.

Do not run:

- `npx playwright install`, `pnpm dlx playwright`, `puppeteer browsers install`
- `apt install`, `snap install`, or any other installer
- a filesystem search for a browser

If the helper reports a missing browser, stop and report the blocker. Do not substitute another browser or a remote URL.

## Preflight

Run this before writing a scenario:

```sh
node AGENTS/batch-loop/test/browser/launch-browser.mjs
```

Expected:

```text
chromium 131.0.6778.33 ok: ok
```

If it fails, the browser setup is the problem, not the feature. Report the exact output.

## Verification levels

Use the ladder in [AGENTS.md](AGENTS.md). The default browser level is a single component; the full app is the exception.

The project owns the dev server, the test runner, and the minimal mount module. Do not assume a framework, package manager, or port.

## Minimal mount contract

Levels 2 and 3 need a browser page that mounts only the component or composition under test. Prefer the project's existing harness, story, playground, or component test page. If the project has none, use the generic loader in [`harness/index.html`](harness/index.html).

### Loader URL

```text
<dev-server-url>/AGENTS/batch-loop/test/browser/harness/index.html
  ?mount=<root-relative-or-absolute-module-url>
  &params=<url-encoded JSON>
  &vars=<url-encoded JSON>
```

- `mount` is a browser-ready ES module served by the same origin. In a Vite project, a `.ts` mount module works; in other setups, point it at a module the dev server serves as native ESM.
- `params` is passed to the mount module; it must be JSON-serializable. Keep it small; for large or non-serializable setup, use the mount module itself.
- `vars` is an optional object of CSS custom properties applied to the document root.

The loader exposes:

```js
window.__harness = { ready, events, result, error }
```

`ready` becomes true after the mount module resolves. `events` collects `recordEvent` calls. `error` contains the failure if mounting throws. Wait for `ready` or `error` before interacting. If the component renders asynchronously, have the mount module resolve after its first render, or wait for the component's own signal as well.

### Mount module

The project owns this file. It exports:

```js
export async function mount({ root, params, recordEvent }) {
    // Mount only the component or composition under test.
    // recordEvent(name, ...args) for observable results.
    return { /* optional serializable handles */ }
}
```

The loader is framework-agnostic; the mount module uses the project's framework. Keep it minimal: import only the component or composition under test and the fakes it needs. Do not import the app entry. Pass serializable values to `recordEvent`; anything else is stored as a string.

Example (vanilla DOM, no framework):

```js
export async function mount({ root, params, recordEvent }) {
    const button = document.createElement('button')
    button.textContent = params.label ?? 'Test'
    button.addEventListener('click', () => recordEvent('clicked'))
    root.append(button)
    return { label: button.textContent }
}
```

If the project's dev server cannot serve the loader, copy it into the project's test tooling or use the project's own harness. Do not fall back to the full app.

### Build the URL

```js
import { launchChromium, buildHarnessUrl } from './AGENTS/batch-loop/test/browser/launch-browser.mjs'

const browser = await launchChromium()
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(
        buildHarnessUrl('http://127.0.0.1:5199/', {
            mount: '/test-harness/button.js', // replace with the project's mount module
            params: { label: 'Save' },
            vars: { '--ui-test-color': '#f00' },
        }),
    )
    await page.waitForFunction(() => window.__harness?.ready || window.__harness?.error)

    const error = await page.evaluate(() => window.__harness.error)
    if (error) throw new Error(error)

    // Interact and assert.
} finally {
    await browser.close()
}
```

`buildHarnessUrl` derives the loader path from the helper location, so the agent folder must be under the project root and served by the dev server. If it is not, use the project's harness URL instead.

## Use the helper

```js
import { launchChromium } from './AGENTS/batch-loop/test/browser/launch-browser.mjs'

const browser = await launchChromium()
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto('<loopback-url>')
    await page.locator('<app-ready-selector>').waitFor()

    // Interact and assert here.
} finally {
    await browser.close()
}
```

Wait for a concrete app-ready selector or state. Avoid `networkidle` as the only readiness check.

Run the scenario from the project root so the relative import resolves. If the file lives outside the project, import the helper by its absolute path.

`launchChromium()` sets:

- `executablePath` to the local Chromium wrapper or binary;
- `TMPDIR=/tmp` (required, see troubleshooting);
- `--no-sandbox` and `--enable-unsafe-swiftshader` (canvas/WebGL);
- headless mode.

Pass Playwright launch options to override, for example `launchChromium({ headless: false })`.

## CLI smoke check

```sh
# Open any loopback URL, print status/title/canvas count, close.
node AGENTS/batch-loop/test/browser/launch-browser.mjs <loopback-url>

# Also save a full-page screenshot (the directory is created).
node AGENTS/batch-loop/test/browser/launch-browser.mjs <loopback-url> <screenshot.png>
```

## Serve the project

Read the project's `package.json` or README for its dev-server command and URL. Use a loopback address, wait for HTTP 200, and stop the server when the scenario finishes.

```sh
# Examples; use the project's actual command.
pnpm dev
npm run dev
python3 -m http.server 5199 --bind 127.0.0.1
```

Wait for it:

```sh
for _ in $(seq 1 100); do
    if curl -fsS <loopback-url> >/dev/null 2>&1; then
        break
    fi
    sleep 0.2
done
```

Test only loopback URLs, never a remote or production site.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Chromium exits with code `133`, no output | `TMPDIR` is the deep harness path; Chrome's singleton socket exceeds the 108-byte Unix limit | Use the helper or run with `TMPDIR=/tmp` |
| `Executable doesn't exist ... chromium_headless_shell-1148` | Playwright's default headless-shell path | Use the helper or pass `executablePath`; do not install |
| `Looks like Playwright Test ... just installed` banner | Same missing default browser | Ignore it; use `executablePath` |
| `Cannot find playwright-core` | The cached npx package is gone | Report the blocker; do not install |
| Launch fails with `Target page, context or browser has been closed` | Wrong browser or executable selected | Use `launchChromium()` |
| WebGL/canvas is blank or software-WebGL warnings appear | Chrome 131 needs the SwiftShader opt-in | The helper sets `--enable-unsafe-swiftshader` |
| An `npx playwright` command resolves a different version | `npx` picked another cached package | Do not use `npx`; use the helper |
| `window.__harness.error` is set | The mount module failed | Read the error; fix the mount module or its imports |
| `buildHarnessUrl` throws | The agent folder is outside the project root | Use the project's own harness URL |

## Evidence

Write screenshots and logs outside the repository (the session temp directory is approved) or to a gitignored path. Do not commit them. Keep test scripts out of the application source tree.
