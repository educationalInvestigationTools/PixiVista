# Shared Batch Loop

Each workstream runs its own instance of this loop. The loop is a procedure, not another coordinating agent. The owning workstream calls its agents, receives their results, and decides what to do next. The agents in the loop do not hand batches directly to one another. The workstream supplies external approval decisions and routes work outside the batch.

## Agents

- [Implementation Agent](implementation/AGENTS.md): makes the scoped code changes and returns the diff.
- [Test Agent](test/AGENTS.md): chooses the specialists needed to verify the batch and returns their results.
- [Code Quality Agent](../code-quality/AGENTS.md): reviews the tested diff against its shared rules and returns the reviewed batch or findings.

## Agent Instances

Give every agent call in the loop a new instance. Do not continue a previous instance, even when revising the same batch.

The owning workstream carries the batch forward instead. It gives each new instance the information it needs. 

## Run a Batch

1. Give the Implementation Agent the scope, expected behavior, and any approved design, contract, or feedback it needs. Keep the diff limited to one workstream and one step.
2. Give the diff and expected behavior to the Test Agent. If verification finds a code defect, send the failure back to the Implementation Agent and test the revised diff. Resolve blocked or incomplete verification before moving on. If no checks apply to a batch, record why rather than reporting it as tested.
3. Send the verified diff to the Code Quality Agent. Address findings before handing the batch off. Any code change goes back through the affected tests and quality review.
4. The owning workstream takes the agent-reviewed diff and test results through its own approval process. An explicit approval completes the batch. If the workstream receives requested changes, restart at the appropriate step with a new instance.

## Route Feedback

- **Code changes:** Send the scoped correction to the Implementation Agent, then verify and review the revised batch. Keep out-of-scope fixes out of this diff; the owning workstream routes them separately.
- **Missing or incorrect verification:** Send the issue to the Test Agent. It decides which specialist can address it.
- **Review clarification:** Ask the Code Quality Agent to clarify findings on an unchanged, verified diff.
- **Design changes:** When a design decision is needed, return to the workstream's design approval process before implementing the revised design.
