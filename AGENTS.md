# Agent Guide for This Project

## Rules

- Avoid downloading dependencies. Check the local pnpm store offline first.
  - If a dependency is unavailable, do not introduce code that requires it. Record the package name, the workaround, and the migration or adoption steps under [Pending dependencies](dependencies.md#pending-dependencies).
  - When internet access is available, the maintainer will fetch the dependency and remove its pending entry. Adopt it only once it is available.
  - When downloading dependencies, use pnpm, never npm, with `--config.fetchTimeout=6000000 --config.networkConcurrency=1`.
