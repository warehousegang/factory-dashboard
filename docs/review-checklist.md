# PR review checklist

The `review` check (`.github/workflows/review.yml`) runs a read-only Claude
reviewer on every PR. It reads this file, `CLAUDE.md` and `AGENTS.md` from
`main`, never from the PR branch, and checks the PR against the items below.

## How findings are reported

Every finding is one inline comment on a changed line, starting with a tag:

```
[item N · name · must-fix] what is wrong and what to do
[item N · name · nit] optional suggestion
[item 6 · protected path · needs-human] which protected file changed
```

- `must-fix`: the PR breaks an item below, or has a real bug. Blocks merge.
- `nit`: style or a small improvement. Does not block.
- `needs-human`: only for item 6. Does not fail the check; the workflow adds
  the `needs-human` label so a human reviews and merges the PR by hand.

A finding about the whole PR (for example the contract or the size) goes on
the first changed line of the most relevant file.

The `review` check passes when the run posts no `must-fix` comment, and fails
otherwise.

## Items

1. **contract** — The PR description fills in the task contract from the PR
   template: task (ticket), allowed paths, acceptance items, test command and
   evidence. Every acceptance item has evidence (CI link, output, screenshot)
   and the diff actually does what the item says.
2. **allowed paths** — Every changed file is inside the allowed paths listed
   in the contract.
3. **test expectations** — No existing test has its expected value, assertion
   or matcher changed, and no test is skipped, weakened or deleted. New tests
   and new assertions are fine.
4. **secrets** — No secrets, tokens, passwords or private keys in the diff.
   Config comes from environment variables (see `.env.example`).
5. **size** — The PR changes fewer than 400 lines (additions + deletions),
   not counting `package-lock.json` and `drizzle/meta/`.
6. **protected path** — If the PR changes anything under `.github/`, or
   `CLAUDE.md`, or `AGENTS.md`, tag it `needs-human`, never `must-fix`.
   Humans own these files; such PRs are reviewed and merged by hand.
7. **correctness** — The code does what the contract says, with no obvious
   bug (wrong logic, wrong sort order, off-by-one, unhandled error).
