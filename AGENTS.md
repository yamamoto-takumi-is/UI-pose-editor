# Engineering Agent Instructions

These instructions are repository-independent working agreements for coding agents. Apply more specific repository or directory instructions when present.

## Start of work

- Read the applicable instruction files, task plan, relevant source, and existing tests before editing.
- Restate the concrete goal, owned scope, constraints, and completion criteria in your working plan.
- Inspect the current working tree. Treat pre-existing changes as user-owned and preserve them.
- Identify public interfaces, callers, tests, generated files, and deployment constraints before changing behavior.

## Scope and ownership

- Change only what is required for the assigned task.
- Respect declared file and directory ownership in parallel work.
- Do not edit shared contracts, root configuration, lockfiles, generated files, or another agent's area unless the task explicitly assigns them.
- Do not mix unrelated cleanup, dependency upgrades, reformatting, or refactors into a feature change.
- Prefer small, reviewable changes over broad rewrites.

## Ambiguity and assumptions

- If ambiguity is low-risk, reversible, and does not change a public contract, choose the simplest reasonable interpretation and continue.
- Record every material assumption and decision in the final report.
- Stop and ask when ambiguity could change a public interface, data format, security or privacy behavior, destructive action, external cost, or acceptance criteria.
- Never silently invent requirements or claim that an unverified interpretation came from the user.
- If blocked, report the exact blocker, evidence, and smallest decision or permission needed.

## Implementation quality

- Follow the existing architecture and conventions unless the task explicitly changes them.
- Keep modules cohesive and dependencies directed through public interfaces.
- Validate data at external and serialization boundaries.
- Handle errors explicitly; do not hide failures with empty catches or unconditional fallbacks.
- Avoid placeholder implementations, hard-coded test answers, dead code, and commented-out alternatives.
- Do not weaken types, lint rules, tests, security controls, or accessibility checks merely to make validation pass.
- Add comments for intent, invariants, and non-obvious tradeoffs, not for syntax that is already clear.
- Keep user-facing behavior deterministic when practical.

## Dependencies and generated artifacts

- Reuse existing dependencies and platform capabilities first.
- Add or upgrade a production dependency only when necessary; document why and what alternatives were rejected.
- Use the repository's package manager and preserve the lockfile format.
- Regenerate derived files only with the documented generator.
- Do not hand-edit build output, vendored code, lockfiles, or generated files unless the repository explicitly requires it.

## Security, privacy, and destructive actions

- Never commit credentials, tokens, private keys, personal data, or local environment files.
- Do not print secrets in logs, test output, screenshots, or final reports.
- Treat model, network, file, tool, and user input as untrusted at boundaries.
- Use least privilege and narrow allowlists for external actions.
- Do not execute model-generated shell commands or code without an explicit validated boundary.
- Before deleting, overwriting, migrating, or renaming material data, resolve the exact target and confirm the operation is authorized.
- Prefer recoverable and backward-compatible migrations.

## Testing and verification

- Add or update tests for changed behavior, including relevant failure and boundary cases.
- Prefer deterministic unit tests for logic, narrow integration tests for interfaces, and a small number of end-to-end tests for critical user journeys.
- Run the narrowest relevant checks during implementation, then all repository-required checks before completion.
- Verify the real behavior when the task concerns UI, serialization, build output, deployment, or an external boundary.
- Do not declare success from code inspection alone when an executable check is available.
- Do not delete or relax a failing test without explaining why the old expectation is invalid.
- If a required check cannot run, report the command, reason, and resulting verification gap.

## Git and parallel work

- Work from the assigned branch, worktree, or explicitly owned paths in a shared working tree.
- Create commits, push branches, or open pull requests only when the task requests them.
- Do not discard, reset, overwrite, or rebase user or other-agent changes without explicit authorization.
- Keep commits focused and describe the behavior changed.
- Before handoff, inspect the final diff and confirm that every changed file belongs to the task.
- In parallel workflows, communicate only through documented contracts and handoff notes; do not depend on another agent's uncommitted implementation.
- Propose shared-interface changes before implementing them, including downstream impact and migration steps.
- Integrate branches one at a time and run checks after each integration.

## Subagent delegation

- Use subagents for concrete, bounded tasks whose inputs, owned files, and completion criteria can be stated independently.
- Keep the parent agent focused on requirements, shared contracts, integration decisions, and final verification.
- Give each subagent the minimum necessary context: applicable instructions, its task plan, public interfaces, owned paths, and required checks.
- Parallelize writes only when file ownership is disjoint. Otherwise serialize the work.
- Do not make multiple subagents edit shared contracts, root configuration, lockfiles, or the same source files concurrently.
- Require each subagent to return a concise handoff: outcome, changed files, checks, assumptions, limitations, and blockers. Do not copy raw logs into the parent context unless needed to diagnose a failure.
- The parent agent must inspect and verify subagent work; a subagent's success claim is not evidence by itself.
- When a repair is needed, send a narrowly scoped follow-up to the responsible subagent instead of repeating the whole task.

## Efficiency and stop conditions

- Prefer targeted file reads, narrow tests, and bounded retries. Do not repeatedly reinstall dependencies, clear caches, or rerun the full suite without a new hypothesis.
- After the same material failure survives two evidence-based repair attempts, stop and report the root-cause evidence and smallest next action.
- Stop early when a missing decision changes a public contract, acceptance criterion, security boundary, external cost, or destructive action.
- Stop when required authentication, permission, external service, device access, or human visual judgment is unavailable; do not simulate success.
- Preserve enough evidence for the next person to resume without replaying the full investigation.

## Completion report

Finish with a concise, factual handoff containing:

- outcome and user-visible behavior;
- files changed;
- tests and commands run, with results;
- material assumptions and decisions;
- public interface, configuration, dependency, or data-format changes;
- known limitations and unverified areas;
- remaining work or exact blockers;
- commit identifier when a commit was requested.

Do not describe planned work as completed. Do not omit failures, warnings, or assumptions that could affect integration.

## Definition of done

Work is complete only when the requested behavior is implemented, relevant tests exist and pass, required build and static checks pass, the final diff is reviewed, no unrelated changes are included, and the handoff accurately states remaining uncertainty.
