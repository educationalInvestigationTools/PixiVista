# Development workflow

Every change is developed from `dev`, merged back into `dev`, delivered to
`main`, and tracked by an issue on the configured `origin` server.

## 1. Check the origin issues first

Before doing anything — planning, coding, branching, or opening a new issue —
check the issues published on the `origin` Git server, both open and closed. They
tell whether a related situation has already been dealt with, and previous
issues are the memory of the repository.

This workflow assumes two Git servers are already configured as the `origin`
and `backup` remotes, and that `origin` hosts the repository's issues. It does
not depend on a particular hosting product; derive the issue page from the
configured remote instead of hardcoding an instance URL:

```bash
remote=$(git remote get-url origin)
echo "${remote%.git}/issues"
```

If `origin` uses an SSH URL (`git@host:owner/repo.git`), open the equivalent
`https://host/owner/repo/issues` in the browser.

## 2. Dependencies

The dependency ledger lives in [`dependencies.md`](dependencies.md), which is
gitignored and kept local. If it does not exist yet, create it with a
`# Dependencies` heading and a `### Pending dependencies` section before
recording an entry.

- Avoid downloading dependencies. Check the local pnpm store offline first.
  - If a dependency is unavailable, do not introduce code that requires it.
    Record the package name, the workaround, and the migration or adoption steps
    under [Pending dependencies](dependencies.md#pending-dependencies).
  - When internet access is available, the maintainer will fetch the dependency
    and remove its pending entry. Adopt it only once it is available.
  - When downloading dependencies, use pnpm, never npm, with
    `--config.fetchTimeout=6000000 --config.networkConcurrency=1`.

## 3. Local development

Development requires Node `^20.19.0` or `>=22.12.0` and
`pnpm@12.5.1` (declared in `package.json`).

```bash
pnpm install
pnpm run dev
```

Useful checks:

```bash
pnpm run type-check
pnpm test
pnpm run lint
pnpm run format
pnpm run build
```

## 4. Remotes and branches

The workflow expects two Git servers already configured as remotes:

- `origin`: primary Git server; hosts the repository's issues and the canonical
  `main` and `dev` branches.
- `backup`: backup Git server mirroring the repository; push delivered `main`
  and `dev` commits there too.

Branches:

- `main`: delivered history. It should match `origin/main` and `backup/main`.
- `dev`: integration branch and base for all development. Keep the main checkout
  on `dev` when working; only switch to `main` to deliver `dev`.

Confirm the remotes with `git remote -v` if anything looks unexpected.

## 5. Open the tracking issue

Open an issue on the configured `origin` server once the plan is ready. Paste
the plan into the description:

- the problem or goal and why it matters,
- the proposed approach and the alternatives that were ruled out,
- the files or modules expected to change,
- how the change will be verified (commands, tests, manual walkthrough),
- anything explicitly out of scope.

Use the eventual commit summary as the title, for example
`feat(plot): keep channel visibility changes on the render tick`. The issue
stays open until the work is merged and pushed.

## 6. Create the worktree

Keep worktrees under the runtime directory, outside the main checkout:

```bash
repo_name="$(basename "$(git rev-parse --show-toplevel)")"
runtime_dir="${XDG_STATE_HOME:-$HOME/.local/state}/$repo_name"
worktree="$runtime_dir/worktrees/$repo_name-<feature>"

git fetch origin
git switch dev
git pull --ff-only origin dev
mkdir -p "$runtime_dir/worktrees"
git worktree add "$worktree" -b feature/<feature> dev
```

If you work from OpenCode or OpenChamber, follow the session steps in section 7
as well.

## 7. Working from OpenCode/OpenChamber

This section applies only when the development session runs in
OpenCode/OpenChamber.

`$XDG_STATE_HOME` is the runtime area of the active OpenCode/OpenChamber
profile, so the worktree lands under that profile instead of next to the main
checkout.

After creating the worktree, move the OpenCode session to it, so OpenChamber
registers it as its own project:

```text
session.move({ directory: "<absolute worktree path>" })
```

`opencode.session.move` is the Code Mode tool; the SDK exposes the same
operation as `session.move`. The move applies at the next safe boundary, so
check the session directory before running destination-dependent commands.

Before removing a worktree, move the session back to the main checkout;
otherwise OpenChamber keeps a project pointing at a deleted directory:

```text
session.move({ directory: "<main checkout>" })
```

## 8. Implement and verify

Work inside the worktree. Commit with
[Conventional Commits](https://www.conventionalcommits.org/) messages that
reference the issue, so the history points back to the plan:

```bash
git add <files>
git commit -m "feat(<scope>): describe the change" -m "Refs #<issue>"
```

Run the relevant checks before committing (`pnpm run type-check`, `pnpm test`,
`pnpm run lint`, and `pnpm run build` when the change warrants them). Before
every commit, review the staged diff for leaks: no hardcoded personal or
machine-specific paths (home directories, local dataset locations), credentials,
tokens, keys, or local-only URLs. Use the repository's aliases or relative
references instead of absolute paths. The configured Git author identity is fine
and does not need to be hidden. If the implementation departs from the plan, add
a comment to the issue describing what changed and why; the issue is the memory
of the work.

## 9. Merge into `dev`

From the main checkout:

```bash
cd <main-checkout>
git switch dev
git merge --no-ff feature/<feature> -m "merge: describe the change"
```

## 10. Deliver to `main`

Push `dev` to both remotes, merge it into `main`, push `main` to both remotes,
and return to `dev`:

```bash
git push origin dev
git push backup dev

git switch main
git pull --ff-only origin main
git merge --no-ff dev -m "merge: describe the change"
git push origin main
git push backup main

git switch dev
```

## 11. Close the issue and remove the worktree

Collect the commits that reference the issue, then remove the worktree (the
`$worktree` path from step 6) and the merged feature branch:

```bash
git log --oneline --grep="#<issue>" dev
git worktree remove "$worktree"
git branch -d feature/<feature>
```

Post the commits as the final issue comment, note the pull requests or
deviations, and close the issue. For example:

```text
Implemented in 846cdcb, merged to dev in 367ed55, delivered in 137b117.
```

A commit pushed to the default branch that says `Closes #<issue>` also closes
the issue automatically, but the closing comment keeps the trail readable.

`git worktree remove` refuses a dirty worktree; commit or stash its changes
first. If the feature is dropped instead of merged, close the issue as
cancelled, remove the worktree with `git worktree remove --force` and delete the
branch with `git branch -D`.

## 12. Alias

The repository does not use relative paths for its modules. Instead, imports go
through aliases rooted in `src`, so once an alias prefix is written, the rest of
the path is resolved from that root as if it were absolute, regardless of where
the importing file lives.

- `@` points to `src/lib`.
- `@assets` points to `src/assets`.

For example, modules under `src/lib` import shared code as `@/core/...` instead
of climbing directories with `../`, and assets are referenced as
`@assets/icons/...`. The mappings are declared in `tsconfig.app.json` and
mirrored in `vite.config.ts` and `vitest.config.ts`; keep them in sync when
adding or changing an alias.