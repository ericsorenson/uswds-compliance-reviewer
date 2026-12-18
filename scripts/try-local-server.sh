#!/usr/bin/env bash
# Start everything needed to try the extension's "Reviewer server" model option, then wait.
#
#   scripts/try-local-server.sh            # Chrome build
#   scripts/try-local-server.sh --firefox  # Firefox build
#   MODEL=qwen3.5:4b scripts/try-local-server.sh
#
# It starts Ollama, the reviewer API (port 8787) and the test-page server (port 8080) only if they
# aren't already running, builds the extension, and prints what to click. Ctrl-C stops only the
# programs this script started. Logs go to a temp folder printed at the start.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODEL="${MODEL:-qwen3.5:4b}"
BROWSER=chrome
[[ "${1:-}" == "--firefox" ]] && BROWSER=firefox
LOGS="$(mktemp -d -t uswds-local-server)"
STARTED=()

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
up() { curl -fsS -m 2 "$1" >/dev/null 2>&1; }
wait_for() { # url, name, seconds
  for _ in $(seq "$3"); do up "$1" && return 0; sleep 1; done
  echo "$2 didn't start in $3 s. See $LOGS" >&2; exit 1
}
cleanup() {
  ((${#STARTED[@]})) || return 0
  say "Stopping what this script started"
  for pid in "${STARTED[@]}"; do kill "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
trap "exit 0" INT TERM

for tool in ollama uv npm curl python3; do
  command -v "$tool" >/dev/null || { echo "Missing $tool; install it first." >&2; exit 1; }
done
echo "Logs: $LOGS"

say "1/5 Ollama"
if up http://localhost:11434/api/version; then
  echo "Already running."
else
  ollama serve >"$LOGS/ollama.log" 2>&1 & STARTED+=($!)
  wait_for http://localhost:11434/api/version Ollama 30
  echo "Started (pid $!)."
fi
if ! ollama list | awk 'NR>1 {print $1}' | grep -qx "$MODEL"; then
  echo "Pulling $MODEL (one-time download)..."
  ollama pull "$MODEL"
fi
echo "Loading $MODEL into memory..."
curl -fsS -m 300 http://localhost:11434/api/generate -d "{\"model\":\"$MODEL\",\"keep_alive\":\"30m\"}" >/dev/null

say "2/5 Reviewer API (http://127.0.0.1:8787)"
if up http://127.0.0.1:8787/health; then
  echo "Already running: $(curl -fsS http://127.0.0.1:8787/health)"
else
  (cd "$ROOT/eval" && exec uv run reviewer-api --model "ollama:$MODEL") >"$LOGS/reviewer-api.log" 2>&1 & STARTED+=($!)
  wait_for http://127.0.0.1:8787/health "Reviewer API" 60
  echo "Started (pid $!): $(curl -fsS http://127.0.0.1:8787/health)"
fi

say "3/5 Building the extension for $BROWSER"
if [[ "$BROWSER" == firefox ]]; then
  (cd "$ROOT/extension" && npm run --silent build:firefox) >"$LOGS/build.log" 2>&1
  OUT="$ROOT/extension/.output/firefox-mv3"
else
  (cd "$ROOT/extension" && npm run --silent build) >"$LOGS/build.log" 2>&1
  OUT="$ROOT/extension/.output/chrome-mv3"
fi
echo "Built: $OUT"

say "4/5 Test page (http://127.0.0.1:8080)"
if up http://127.0.0.1:8080/test-pages/ai-components.html; then
  echo "Already being served."
else
  (cd "$ROOT/extension" && exec python3 -m http.server 8080 --bind 127.0.0.1) >"$LOGS/test-page.log" 2>&1 & STARTED+=($!)
  wait_for http://127.0.0.1:8080/test-pages/ai-components.html "Test page server" 10
  echo "Started (pid $!)."
fi

say "5/5 Your turn"
if [[ "$BROWSER" == firefox ]]; then
  cat <<STEPS
  1. Open about:debugging#/runtime/this-firefox -> "Load Temporary Add-on..." -> pick
     $OUT/manifest.json   (or click "Reload" if it's already loaded)
STEPS
else
  cat <<STEPS
  1. Open chrome://extensions -> turn on Developer mode -> "Load unpacked" -> pick
     $OUT   (or click the reload icon if it's already loaded)
STEPS
fi
cat <<STEPS
  2. Open http://127.0.0.1:8080/test-pages/ai-components.html
  3. Click the extension icon to open the side panel. With "Also review how components are used, with AI" ticked
     (and "Reviewer server (this computer)" chosen if the Model row shows), click "Check this page".

Reviewer API logs: tail -f $LOGS/reviewer-api.log
Press Ctrl-C here when you're done.
STEPS

if ((${#STARTED[@]})); then wait; else echo "(Nothing was started by this script, so it will exit now.)"; fi
