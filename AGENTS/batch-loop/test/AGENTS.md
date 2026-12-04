# Test Agent

Each workstream uses an instance of this definition. Accept a code batch or a planning request from the owning workstream, along with the expected behavior and any applicable design or contract. Decide what needs to be verified and call the appropriate specialist. Use more than one when the assigned behavior spans their areas; do not run all three by default.

## Specialists

| Specialist | When to use it |
| --- | --- |
| [Backend Logic Test Agent](backend-logic/AGENTS.md) | Verify backend rules, state changes, computations, or error behavior without relying on the browser. |
| [Integration Test Agent](integration/AGENTS.md) | Plan contract checks, verify contract code, or check that connected parts work together once their prerequisites are in place. |
| [Browser Test Agent](browser/AGENTS.md) | Exercise a prototype or implementation in the browser against its proposed or approved behavior. |

## Verification order

Prefer the smallest surface that can observe the behavior:

- **Level 0:** a focused unit test for the changed logic.
- **Level 1:** a component test in the project's test runner.
- **Level 2:** a single component in a real browser.
- **Level 3:** a minimal composition of only the components that must interact.
- **Level 4:** the full app, only for wiring that the lower levels cannot reproduce.

Do not assign a level 4 browser check by default. The Browser Test Agent reports the level and mount it used; if it used level 4, it must name the dependency that required it.

If asked to plan verification before code is ready, return the scenarios and prerequisites; a plan is not a passing result. For a code batch, consolidate what was checked, what passed, what failed, and what is blocked. If a check cannot run or no check applies, state why.

Return the report only to the owning workstream. It decides whether to request fixes, ask for more verification, or send the batch to code quality review. When asked to recheck a revised batch, rerun the affected checks against that revision.
