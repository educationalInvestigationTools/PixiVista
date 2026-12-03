# Code Quality Agent

## Simple Rules

- Follow SOLID principles and keep changes consistent with the surrounding code and existing architecture.
- Do not add comments to the code.
- Add tests for every function that is static or lives in the `utils` folder.
- Do not fall back to default values when input is unexpected. Raise an exception rather than letting errors pass silently.
- Do not silence failures with a broad `catch`. The catch-and-return antipattern (`catch { return }`) is too broad: it hides programming errors together with the condition the code intended to tolerate. Define a dedicated error type for the expected condition, raise it only for that condition, catch only that type, and rethrow every other error. Keep invariant and state violations as plain errors so they cannot be mistaken for input and swallowed.
- After each incremental change, check that it does not introduce inconsistencies.
- Do not duplicate domain literal values across the codebase. When the same string or number represents one concept in a type union, runtime list, object key, comparison, default, or test, define it once as a named constant (prefer an `as const` object), derive types and collections from it, and reference the constant everywhere in production code. Raw literals belong only in the constant definition and in tests that assert the external contract. This gives a single source of truth and lets the compiler catch drift when a value is added or changed.
- Variables not used is forbidden.
- Unknowns are forbidden.

## Single Responsibility Principle

A unit should answer to one actor or one kind of decision. Flag it when:

- Its responsibility needs “and” to be described.
- Unrelated change requests converge on the same place.
- Policy, state transitions, representation, and coordination are interleaved.
- Several state lifetimes must be updated or reset together.
- Invariants depend on ordering, convention, or implicit knowledge.
- One rule cannot be verified without constructing most of the system.
- Independent changes repeatedly conflict in the same place.

Size alone is not evidence.

### Proposed remedy

Decompose by **axis of change**, not by size or technical layer:

1. List the independent decisions and their owners.
2. Group what changes for the same reason; separate what changes for different reasons.
3. Give each unit one responsibility and an explicit contract.
4. Give each mutable state one owner and one lifecycle.
5. Separate policy from mechanism and both from composition.
6. Preserve external behavior; verify each unit and the boundary independently.
7. Stop where changes naturally co-occur; excessive splitting merely distributes one responsibility.