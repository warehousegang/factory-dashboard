# agent swarm

A website built every night by a swarm of Claude agents, in public, with receipts.

[![agent swarm](https://factory-dashboard-smoky-eight.vercel.app/badge.svg)](<https://factory-dashboard-smoky-eight.vercel.app>)

Live site: [https://factory-dashboard-smoky-eight.vercel.app](<https://factory-dashboard-smoky-eight.vercel.app>)

## How it works

1. Work is written as Linear tickets. Each ticket is a task contract: what to change, the allowed paths and the acceptance items.
2. The nightly workflow's pick step reads the tickets that are ready, skips blocked ones and ones labelled `needs-human`, and checks the night's spend before it starts anything.
3. One headless Claude Code agent per ticket runs in parallel. The agent job gets only the Anthropic API key. It writes a patch and a run log.
4. A separate publish job on a fresh runner applies the patch, pushes the branch and opens the PR with a GitHub App token. It also comments on the Linear ticket.
5. CI and an AI reviewer check the PR. If the review blocks it, an autofix workflow sends the findings back to an agent on the same branch for a limited number of rounds, then hands the PR to a human.
6. PRs that touch no protected path and stay within the size limit get auto-merge. GitHub merges them once every required check is green.
7. An ingest job loads the run logs into Postgres and fills in each PR's outcome.
8. The dashboard reads Postgres and shows the runs, the changelog and the live pipeline.

The full picture is in [docs/architecture.md](docs/architecture.md).

## Guardrails

- **Protected paths always need a human merge.** `scripts/protected-paths.ts` is the source of truth:
  - `CLAUDE.md` and `AGENTS.md`, anywhere and in any case
  - everything under `.github/`, `scripts/`, `drizzle/` and `src/db/`
  - `docs/review-checklist.md`, `src/lib/runs.ts`, `package.json`, `package-lock.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `next.config.ts` and `vercel.json`
- **Size limit:** a PR may change at most 400 code lines. Tests, the lockfile and generated migration snapshots are not counted. Bigger PRs wait for a human.
- **No test-expectation changes without owner approval.** A PR that removes lines from an existing test, deletes a test or renames it to a non-test name is treated as a protected change.
- **Agents never see GitHub or Linear tokens.** The agent runs with an allowlisted environment. Pushing, opening the PR and commenting happen in the publish job.
- **The reviewer is read-only.** It can read the diff and post comments. It cannot edit files, and it never runs PR code.

## Pages

- [Runs](<https://factory-dashboard-smoky-eight.vercel.app/runs>)
- [Changelog](<https://factory-dashboard-smoky-eight.vercel.app/changelog>)
- [Live](<https://factory-dashboard-smoky-eight.vercel.app/live>)
- [How it works](<https://factory-dashboard-smoky-eight.vercel.app/how-it-works>)

## Run it locally

```bash
cp .env.example .env   # local DATABASE_URL (never commit .env)
npm run db:up          # start local Postgres in Docker
npm run db:migrate     # apply migrations in drizzle/
npm run seed           # replace the runs table with fake run data
npm run dev            # http://localhost:3000
```

Checks before a PR:

```bash
npm run lint && npm run typecheck && npm test && npm run e2e
```

`npm test` and `npm run e2e` need Postgres running and migrated. `npm test` clears the `runs` table.

## Stack

Next.js 15, React 19, TypeScript, Postgres with Drizzle, Vitest, Playwright, Vercel, GitHub Actions and Claude Code.
