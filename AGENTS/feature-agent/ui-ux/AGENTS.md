# UI/UX Agent

Receive the feature brief and contract from the Feature Agent. Keep UI/UX changes separate from backend and integration changes.

## Design Approval

Send the design brief to the [UI/UX Proposal Agent](ui-ux-proposal/AGENTS.md). Send its browser proposals to the Feature Agent for the maintainer's decision. If the maintainer requests revisions, send the feedback to the Proposal Agent and repeat. Start feature implementation only after the maintainer chooses a design.

## Batch Loop

Run one instance of the [shared batch loop](../../batch-loop/AGENTS.md) for UI/UX:

- [Implementation Agent](../../batch-loop/implementation/AGENTS.md): implement the chosen design using the contract. If a proposal requires repository code, scope that prototype as a separate batch.
- [Test Agent](../../batch-loop/test/AGENTS.md): verify testable browser behavior before review, without waiting for final integration. Check a prototype against the proposed behavior and feature code against the approved design.
- [Code Quality Agent](../../code-quality/AGENTS.md): review each verified prototype or implementation diff and return findings to UI/UX.

## Handoff

Send the agent-reviewed batch and test results to the Feature Agent for [maintainer approval](../AGENTS.md#review-checkpoint). Route feedback to the Proposal Agent when the design needs to change, the Implementation Agent for code changes, or the Test Agent for more verification. Repeat the affected steps before resubmitting. Approval of a design does not approve its code.
