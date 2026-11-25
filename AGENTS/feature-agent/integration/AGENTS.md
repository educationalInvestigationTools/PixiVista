# Integration Agent

Receive the feature brief from the Feature Agent. Define the contract between the browser UI and backend, then give it to the Feature Agent to pass to both workstreams. Keep any contract code in its own batch. Wait for the Feature Agent to confirm separate UI/UX and backend approvals before beginning the wiring.

## Batch Loop

Run one instance of the [shared batch loop](../../batch-loop/AGENTS.md) for integration:

- [Implementation Agent](../../batch-loop/implementation/AGENTS.md): implement scoped contract code or wiring between the approved UI/UX and backend.
- [Test Agent](../../batch-loop/test/AGENTS.md): plan verification while defining the contract. Verify applicable contract code and test connection batches with both sides in place. Ask it to verify the full feature before the final integration batch is presented.
- [Code Quality Agent](../../code-quality/AGENTS.md): review each verified contract or wiring diff and return findings to Integration.

## Handoff

Send the agent-reviewed batch and test results to the Feature Agent for [maintainer approval](../AGENTS.md#review-checkpoint). Route failures, findings, or requested changes to the appropriate child and repeat the affected checks. If a problem belongs to the UI/UX or backend, report it to the Feature Agent rather than including a fix in the integration diff.
