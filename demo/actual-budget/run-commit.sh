#!/bin/sh
# Demo driver: checks one commit of Actual Budget with the tool, network closed.
#   demo/actual-budget/run-commit.sh <work folder> <commit> <port> <out folder> [extra options for the tool ...]
# <work folder> holds repo/ (a clone of github.com/actualbudget/actual). The commit is checked out to <work>/wt/<commit>,
# installed with install scripts off (this step needs the network), then the dev server and the tool each start inside the sandbox.
# RUN_WRAPPER, if set, goes in front of the browser job.
set -e
here=$(cd "$(dirname "$0")/../.." && pwd)
W=${1:?work folder}; SHA=${2:?commit}; PORT=${3:?port}; OUT=${4:?out folder}; shift 4
# Absolute paths: git resolves a relative worktree path against the repository, not against the current folder.
mkdir -p "$W" "$OUT"; W=$(cd "$W" && pwd); OUT=$(cd "$OUT" && pwd)
WT="$W/wt/$SHA"
[ -d "$W/repo/.git" ] || { echo "no clone of Actual Budget at $W/repo: clone it there first"; exit 2; }
git -C "$W/repo" cat-file -e "$SHA^{commit}" 2>/dev/null || { echo "commit $SHA is not in $W/repo"; exit 2; }
mkdir -p "$W/logs" "$OUT"
[ -d "$WT" ] || git -C "$W/repo" worktree add --detach "$WT" "$SHA" >/dev/null 2>&1
if [ ! -d "$WT/node_modules" ]; then (cd "$WT" && env YARN_ENABLE_SCRIPTS=0 YARN_ENABLE_TELEMETRY=0 HUSKY=0 YARN_GLOBAL_FOLDER="$W/yarn-global" yarn install --immutable > "$W/logs/install-$SHA.log" 2>&1); fi
(cd "$WT/packages/desktop-client" && exec sandbox-exec -f "$here/sandbox/offline.sb" env BROWSER=none PORT="$PORT" REACT_APP_BACKEND_WORKER_HASH=dev YARN_ENABLE_SCRIPTS=0 YARN_ENABLE_TELEMETRY=0 \
  yarn vite --mode=browser --host 127.0.0.1 --port "$PORT" --strictPort > "$W/logs/server-$SHA.log" 2>&1) &
# The dev server starts build watchers as children; stopping only the port listener leaves them running. Everything started from this checkout is stopped.
stop() { for p in $(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null); do kill -TERM "$p" 2>/dev/null || true; done; pkill -TERM -f "$WT/" 2>/dev/null || true; }
trap stop EXIT
i=0; until curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/" && [ -f "$WT/packages/loot-core/lib-dist/browser/kcab.worker.dev.js" ]; do i=$((i+1)); [ $i -gt 120 ] && { echo "server did not start"; exit 3; }; sleep 1; done
[ -f "$OUT/screens.json" ] || node "$here/src/cli.ts" map --root "$WT/packages/desktop-client" --out "$OUT/screens.json" >/dev/null
set +e
# Warm-up: a cold dev server compiles on the first request and the app's first start can take minutes. One throwaway capture, result ignored.
${RUN_WRAPPER:-} /bin/sh "$here/scripts/sandboxed.sh" node "$here/src/cli.ts" run --screens "$OUT/screens.json" --base-url "http://127.0.0.1:$PORT" --setup "$here/demo/actual-budget/setup.mjs" --out "$OUT/warm-up" --only budget --widths 1440 --text default --themes light --checkers record-rules --no-captures --quiet > "$OUT/warm-up.log" 2>&1
rm -rf "$OUT/warm-up"
${RUN_WRAPPER:-} /bin/sh "$here/scripts/sandboxed.sh" node "$here/src/cli.ts" run --screens "$OUT/screens.json" --base-url "http://127.0.0.1:$PORT" --setup "$here/demo/actual-budget/setup.mjs" --out "$OUT" --concurrency 2 --quiet "$@" > "$OUT/run.log" 2>&1
code=$?
tail -4 "$OUT/run.log" | cut -c1-220
exit $code
