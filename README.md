# Pixi Vista

## What problem does this aim to solve?

### Introduction:

In some fields, game-like simulations or plots are needed, but what differs between them is the information they represent. It may happen that consumers in the crypto field implement a mechanism for plotting time series from the price changes of crypto coins; this could be state of the art for plotting time series, but it stays in the crypto field. To solve this, the path is to build plotting infrastructure and mechanisms that can be used in different topics. The second challenge is performance: being game-like introduces architecture and performance issues, which, if not handled well, can result in UI freezes, unresponsiveness, and similar problems. Running in the browser has the advantage that, whenever a browser is present, the component can be executed, but it raises the question of how much performance can be obtained compared to a typical GUI or a game framework.

### Conclusion:

The goal of this project is to provide reusable, game-like components ready to adapt to different scenarios and run in the browser, at the best speed that this approach allows — or at least to confirm that the performance provided is at the limit of what can be done in a browser. All of the components will use the same architecture patterns, aiming to find the architecture that provides the best performance, scalability, and flexibility.

Finally, the project intends to provide a game-settings approach: games let users control how much GPU, CPU, and RAM resources to use in their settings, and the components will support the same. This allows consumers with either good or bad hardware to use the components and adjust how much of those resources they use. Keeping with this, it is essential to know where the bottleneck is (disk read speed / RAM speed / CPU speed / GPU speed / etc.) to keep pushing for better performance.

The result should be a library of reusable components, each built with the same architecture patterns.

## Usage

PixiVista exposes its ready-to-use Vue components and supporting types from the
`@pixivsta/core` entry point (see [`src/lib/index.ts`](src/lib/index.ts)).

To use this library in another project, link this folder directly:

```sh
pnpm add path/to/this/folder
```

Then import the public API from `@pixivsta/core` in the client code:

```ts
import { PlotComponent, SignalSourceManager } from '@pixivsta/core'
```

This approach allows using the public API of this library (_index.ts_) in the client code, changes to this library code are automatically reflected, and source code inspections work, since the code isn't modified / bundled / minified.

Development setup, build, test, and contribution instructions live in [`DEVELOPMENT_WORKFLOW.md`](DEVELOPMENT_WORKFLOW.md), separate from the usage instructions above.

## License

Copyright (C) 2026 PixiVista contributors.

GPL-3.0-only. See [`LICENSE`](LICENSE), [`COPYRIGHT`](COPYRIGHT), and [`THIRD_PARTY_NOTICES`](THIRD_PARTY_NOTICES).
