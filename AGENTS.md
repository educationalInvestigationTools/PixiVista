# Agent Guide for This Project

## Code Style and Rules

- Do not add comments to the code.
- Add tests for every function that is static or lives in the `utils` folder.
- Internet access is unreliable, so avoid downloading dependencies. Try to get them from the pnpm store offline first; if a dependency is not available there, document it in a dedicated section of `dependencies.md`. When Internet access is available, I will fetch it and remove the entry from the list. Until then, we cannot use code that depends on it. Once it is available, we will do the adoption/onboarding. In that section of `dependencies.md`, document the workaround you used and how to migrate/adopt the dependency when it becomes available — specifically, its name, the workaround, and the migration steps. When downloading dependencies use pnpm, never npm with the flags --config.fetchTimeout=6000000 --config.networkConcurrency=1 as you.
- Don't fallback to default values, when input is not the expected one, prefer an exception, I prefer that the code raises exceptions rather than silent errors passing through.
- When you do incremental changes, you have to check that you don't introduce inconsistencies along the way.
- Do not duplicate domain literal values across the codebase. When the same string or number represents one concept in a type union, runtime list, object key, comparison, default, or test, define it once as a named constant (prefer an `as const` object), derive types and collections from it, and reference the constant everywhere in production code. Raw literals belong only in the constant definition and in tests that assert the external contract. This gives a single source of truth and lets the compiler catch drift when a value is added or changed.