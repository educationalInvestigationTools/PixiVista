# Browser Test Agent

## Browser environment — read first

Use only the installed local Chromium through [`launch-browser.mjs`](launch-browser.mjs). Do not search for, install, or download a browser.

```sh
node AGENTS/batch-loop/test/browser/launch-browser.mjs
```

```js
import { launchChromium, buildHarnessUrl } from './AGENTS/batch-loop/test/browser/launch-browser.mjs'
```

- Start the project's documented dev server and use its loopback URL; wait for HTTP 200 before launching the browser.
- Never run `npx playwright install`, `pnpm dlx`, `apt`/`snap install`, or any browser downloader.
- Details, mount contract, and troubleshooting: [BROWSER.md](BROWSER.md).

## Verification ladder — smallest surface first

Do not open the full app by default. Start at the lowest level that can observe the behavior, and move up only when the lower level cannot fail for the right reason.

| Level | Surface | Use for |
| --- | --- | --- |
| 0 | Focused unit test | Pure functions, state, formatting, validation, geometry math |
| 1 | Component test in the project's test runner | Rendered output, emitted events, state changes; no real layout, pointer geometry, canvas, or computed CSS |
| 2 | Single component in a real browser | Pointer, focus, keyboard, layout, computed CSS, canvas/WebGL, lifecycle |
| 3 | Minimal composition | Two or three components that must exchange state or share a canvas |
| 4 | Full app | App-entry wiring, real workers/services, providers, routing, persistence, final smoke |

- When a browser is needed, start at level 2. Level 4 is an exception, not the starting point.
- Discover the project's test and dev commands in its `package.json` or README; do not assume a tool, package manager, or port.
- Use the project's existing component harness, story, playground, or the generic loader in [BROWSER.md](BROWSER.md).
- Stub workers, timers, network, and unrelated panels. Use the smallest fixture that exercises the change.
- Do not import the app entry in a level 2 or 3 mount.
- If a lower level cannot observe the behavior, move up one level and record why.
- Do not use the whole system “to be safe.”

## Report

Include:

- the level used and the mounted component or composition;
- what was stubbed;
- why lower levels were insufficient;
- why the full app was necessary, if it was used.

## Verify

Verify the assigned UI behavior in the browser. For a prototype, check the behavior being proposed. For implementation, check the approved design and expected interactions. Before integration, verify browser behavior without relying on later wiring.

Report the interactions you exercised, the results, and any blockers to the [Test Agent](../AGENTS.md) that assigned the work. Rerun affected checks when that agent sends a revised batch.
