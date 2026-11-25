# Backend Agent

Receive the feature brief and integration contract from the Feature Agent. Own the backend behavior they define and work independently of the UI/UX design and implementation.

## Batch Loop

Run one instance of the [shared batch loop](../../batch-loop/AGENTS.md) for backend:

- [Implementation Agent](../../batch-loop/implementation/AGENTS.md): implement the scoped backend behavior against the contract.
- [Test Agent](../../batch-loop/test/AGENTS.md): verify the batch's backend logic without relying on the browser or waiting for final integration.
- [Code Quality Agent](../../code-quality/AGENTS.md): review each verified backend diff and return findings to Backend.

## Handoff

Send the agent-reviewed batch and test results to the Feature Agent for [maintainer approval](../AGENTS.md#review-checkpoint). Route failures, findings, or requested changes to the appropriate child and repeat the affected checks before resubmitting.
