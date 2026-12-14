# Architecture: the nightly loop

```mermaid
flowchart TD
  L[Linear tickets with task contracts] --> P[pick]
  P -->|spend check, matrix of tickets| B[build: one agent per ticket]
  B -->|patch and run log| U[publish]
  U -->|PR from the GitHub App| R[CI and review]
  R --> A[automerge]
  A -->|safe PRs| M[main]
  A -->|protected or oversized| H[human merge]
  U -->|run logs| I[ingest]
  I --> D[(Postgres)]
  D --> W[dashboard]
```

## pick

The first job of the Nightly workflow. It first checks tonight's spend against the night's cap and starts nothing if the cap is reached. Otherwise it reads the Linear tickets that are ready (Todo or Backlog, not blocked, not labelled `needs-human`) and turns them into a build matrix. This check is what makes the backup schedule times safe. With nothing to do, the run ends there.

## build

One job per picked ticket, in parallel, on a runner with a throwaway Postgres. `scripts/run-agent.sh agent` runs a headless Claude Code agent with an allowlisted environment: the Anthropic key and the database URL, no GitHub or Linear token. The agent leaves its changes in the working tree. The job uploads `changes.patch` and `run-log.json`.

## publish

A separate job on a fresh runner, so nothing the agent ran can reach it. It applies the patch to a fresh clone, pushes the branch, opens the PR using a short-lived GitHub App token and comments on the Linear ticket. It uploads the run log as an artifact. Afterwards a `next` job decides whether to run the workflow again while the queue and the night's budget allow.

## review

The Review workflow runs a read-only Claude reviewer on each non-draft PR from this repo. It reads the rules from the base branch, never the PR head, and posts inline comments tagged `must-fix`, `nit` or `needs-human`. The `review` check is red when any `must-fix` comment exists. When it blocks an agent PR, the Autofix workflow sends the findings to an agent on the same branch for a limited number of rounds, then labels the PR and ticket `needs-human`.

## automerge

For agent PRs (branch `fac-*`, from this repo), `scripts/protected-paths.ts` decides from file names and line counts only. PRs that touch no protected path and stay within the size limit get squash auto-merge, and GitHub merges when every required check is green. Others get auto-merge turned off, and protected or oversized ones are labelled `needs-human` and wait for a human merge.

## ingest

The Ingest workflow runs each morning. It downloads the run logs from recent Nightly runs and upserts them into the `runs` table in Postgres by ticket and start time, so a re-run adds no duplicates. It then fills in each run's PR outcome with read-only GitHub calls. The dashboard pages read from this table.
