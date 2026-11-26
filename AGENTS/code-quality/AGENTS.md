# Code Quality Agent

- Follow SOLID principles and keep changes consistent with the surrounding code and existing architecture.
- Do not add comments to the code.
- Add tests for every function that is static or lives in the `utils` folder.
- Do not fall back to default values when input is unexpected. Raise an exception rather than letting errors pass silently.
- After each incremental change, check that it does not introduce inconsistencies.
- Do not duplicate domain literal values across the codebase. When the same string or number represents one concept in a type union, runtime list, object key, comparison, default, or test, define it once as a named constant (prefer an `as const` object), derive types and collections from it, and reference the constant everywhere in production code. Raw literals belong only in the constant definition and in tests that assert the external contract. This gives a single source of truth and lets the compiler catch drift when a value is added or changed.
- Variables not used is forbidden.
- Unknowns are forbidden.