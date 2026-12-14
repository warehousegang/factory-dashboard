# factory-dashboard: Claude Code rules

`CLAUDE.md` and `AGENTS.md` hold the same rules. Agents read whichever one their tool loads.

## Stack

- Next.js 15 (App Router) + TypeScript, React 19
- Postgres 16 with Drizzle ORM (`postgres` driver); migrations in `drizzle/`
- Vitest (unit + integration, 70% coverage gate), Playwright (e2e smoke)
- Deploy: Vercel. Local dev uses Postgres in Docker (`docker-compose.yml`).
- Autofix: when the review blocks an agent PR, `.github/workflows/autofix.yml` sends its must-fix findings back
  to an agent on the same branch, up to 2 rounds, then labels the PR and ticket `needs-human`.

## Commands

| Command | What it does |
| --- | --- |
| `cp .env.example .env` | Local `DATABASE_URL` (never commit `.env`) |
| `npm run db:up` | Start local Postgres in Docker |
| `npm run db:migrate` | Apply migrations in `drizzle/` |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |
| `npm run seed` | Replace the `runs` table with fake run data |
| `npm run dev` | Start the app on http://localhost:3000 |
| `npm run lint` | ESLint, warnings fail |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest with coverage (needs Postgres, migrated; clears the `runs` table) |
| `npm run e2e` | Playwright smoke test (needs Postgres, migrated; seeds it first) |

Full check before a PR: `npm run lint && npm run typecheck && npm test && npm run e2e`

## Rules

1. Keep PRs small: one ticket per PR.
2. A PR may change at most 400 code lines (additions + deletions). Tests (`*.test.*`, `*.spec.*`, `e2e/**`), `package-lock.json` and generated migration snapshots (`drizzle/meta/**`) are not counted. `scripts/pr-size.ts` computes the number. Split work that is bigger.
3. Never edit a test's expected value to make it pass. If a test looks wrong, stop and ask a human.
4. Never touch the protected paths. Humans own them, and a PR that changes one always waits for a human merge:
   `CLAUDE.md` and `AGENTS.md` (anywhere, any case); anything under `.github/`, `scripts/`, `drizzle/` or `src/db/`;
   `docs/review-checklist.md`, `src/lib/runs.ts`, `package.json`, `package-lock.json`, `vitest.config.ts`,
   `playwright.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `next.config.ts` and `vercel.json`.
   `scripts/protected-paths.ts` is the source of truth for this list.
5. Only change files inside the ticket's allowed paths.
6. No secrets in code. Config comes from environment variables. See `.env.example`.
7. Write the failing test first, then the code.
8. Fill in the task contract in the PR template, with evidence for each acceptance item.
