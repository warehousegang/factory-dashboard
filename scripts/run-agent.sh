#!/usr/bin/env bash
# Nightly build for one ticket, in two phases that run in separate jobs (separate runners):
#   agent   - runs `claude -p` (Sonnet) in WORKDIR with an allowlisted environment, so no GitHub
#             or Linear token ever reaches the agent. Writes changes.patch and run-log.json.
#   publish - on a fresh runner: applies the patch to a fresh clone, pushes the branch,
#             opens the PR and comments on Linear. Nothing the agent ran can touch this runner.
# Never prints secrets.
set -euo pipefail

PHASE="${1:?usage: run-agent.sh agent|publish}"
MODEL="${MODEL:-claude-sonnet-5-5}"
case "$MODEL" in *sonnet*) ;; *) echo "refusing model $MODEL: the build job runs Sonnet only" >&2; exit 2 ;; esac
MAX_TURNS="${MAX_TURNS:-40}"
AGENT_TIMEOUT_SECONDS="${AGENT_TIMEOUT_SECONDS:-1440}" # 24 min, inside the job's 30
BASE_BRANCH="${BASE_BRANCH:-main}"
WORKDIR="${WORKDIR:-$PWD}"
LOG="$OUT_DIR/run-log.json"

ticket() { jq -r ".$1" <<<"$TICKET_JSON"; }
log_set() { jq "$@" "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"; }
# Runs a command in WORKDIR with only allowlisted environment variables.
scrubbed() (
  cd "$WORKDIR"
  for v in $(compgen -e); do
    case "$v" in PATH | HOME | LANG | TMPDIR | CI | ANTHROPIC_API_KEY | DATABASE_URL) ;; *) unset "$v" 2>/dev/null || true ;; esac
  done
  exec "$@"
)

run_agent() {
  local prompt start code=0
  prompt="You are working on Linear ticket $(ticket identifier): $(ticket title).
Follow CLAUDE.md. Change only files inside the ticket's allowed paths. Write the failing test first,
then the code. Run npm run lint, npm run typecheck and npm test before you finish.
Do not commit, push or open a PR: leave your changes in the working tree.

Ticket:
$(ticket description)"
  start=$(date +%s)
  rm -f "$OUT_DIR/.timed-out"
  scrubbed claude -p "$prompt" --model "$MODEL" --max-turns "$MAX_TURNS" --output-format json \
    --allowedTools "Read,Edit,Write,Glob,Grep,Bash(npm run lint),Bash(npm run typecheck),Bash(npm test:*)" \
    --disallowedTools "WebFetch,WebSearch" >"$OUT_DIR/agent.json" 2>"$OUT_DIR/agent.err" &
  local pid=$!
  ( sleep "$AGENT_TIMEOUT_SECONDS"; touch "$OUT_DIR/.timed-out"; kill -TERM "$pid" ) >/dev/null 2>&1 &
  local watcher=$!
  wait "$pid" || code=$?
  kill "$watcher" 2>/dev/null || true

  local status=agent-done
  if [ -e "$OUT_DIR/.timed-out" ]; then status=timeout
  elif [ "$code" -ne 0 ] || ! jq -e '.is_error == false' "$OUT_DIR/agent.json" >/dev/null 2>&1; then status=failed
  fi
  local result='{}'
  jq -e . "$OUT_DIR/agent.json" >/dev/null 2>&1 && result=$(cat "$OUT_DIR/agent.json")
  jq -n --argjson r "$result" --arg ticket "$(ticket identifier)" --arg status "$status" --arg model "$MODEL" \
    --argjson secs "$(($(date +%s) - start))" \
    '{ticket: $ticket, pr: null, status: $status, turns: ($r.num_turns // null),
      minutes: (($secs / 60 * 10 | round) / 10), total_cost_usd: ($r.total_cost_usd // null),
      model: (($r.modelUsage // {} | to_entries | max_by(.value.costUSD // 0) | .key) // $model)}' >"$LOG"
  : >"$OUT_DIR/changes.patch"
  [ "$status" = agent-done ] && scrubbed bash -c 'git add -A && git diff --cached --binary' >"$OUT_DIR/changes.patch"
  echo "agent finished: $status"
}

publish() {
  [ -f "$LOG" ] || { echo "no run log: the agent job did not finish" >&2; return 1; }
  [ "$(jq -r .status "$LOG")" = agent-done ] || { echo "nothing to publish: $(jq -r .status "$LOG")"; return 0; }
  if [ ! -s "$OUT_DIR/changes.patch" ]; then log_set '.status = "no-changes"'; echo "agent made no changes"; return 0; fi
  local tmp clone branch pr
  tmp=$(mktemp -d)
  clone="$tmp/repo"
  branch=$(ticket branch)
  # Token comes from GH_TOKEN via a credential helper, never from a URL or argument.
  g() { git -c core.hooksPath=/dev/null -c credential.helper= \
    -c credential.helper='!f() { echo username=x-access-token; echo "password=$GH_TOKEN"; }; f' "$@"; }
  g clone -q --depth 1 --branch "$BASE_BRANCH" "$REPO_URL" "$clone"
  cd "$clone"
  g checkout -q -b "$branch"
  g apply --index "$OUT_DIR/changes.patch"
  g -c user.name=factory-agent -c user.email=factory-agent@users.noreply.github.com \
    commit -qm "$(ticket identifier): $(ticket title)"
  g push -q origin "$branch"
  ticket prBody >"$tmp/body.md"
  pr=$(gh pr create --repo "$GITHUB_REPOSITORY" --base "$BASE_BRANCH" --head "$branch" \
    --title "$(ticket identifier): $(ticket title)" --body-file "$tmp/body.md" | tail -1)
  log_set --arg pr "$pr" '.pr = $pr | .status = "pr-opened"'
  echo "opened $pr"

  (umask 077; printf 'Authorization: %s\n' "$LINEAR_API_KEY" >"$tmp/auth")
  jq -n --arg id "$(ticket identifier)" --arg body "[agent] PR: $pr" \
    '{query: "mutation($id: String!, $body: String!) { commentCreate(input: {issueId: $id, body: $body}) { success } }",
      variables: {id: $id, body: $body}}' -c >"$tmp/comment.json"
  curl -sS https://api.linear.app/graphql -H @"$tmp/auth" -H 'Content-Type: application/json' \
    --data "$(cat "$tmp/comment.json")" | jq -e '.data.commentCreate.success' >/dev/null \
    || { echo "Linear comment failed" >&2; return 1; }
  rm -f "$tmp/auth"
}

case "$PHASE" in
  agent) run_agent ;;
  publish) publish ;;
  *) echo "unknown phase: $PHASE" >&2; exit 2 ;;
esac
