#!/bin/sh
# Driver: checks one build of Apache Superset's frontend with the tool, network closed.
#   demo/superset/run-commit.sh <work folder> <frontend commit> <port> <out folder> [extra options for the tool ...]
# <work folder> holds, made beforehand (those steps need the network; see docs/second-app-superset.md):
#   repo/            a checkout of github.com/apache/superset; its Python code is the backend for every run
#   venv/            a Python environment with that checkout installed
#   home/            superset_config.py, the SQLite databases, and test-login.env (the local test admin)
#   assets/<commit>  the built frontend of each commit to check
# The backend stays at one commit; only the built frontend changes between runs. The server and the tool each start inside the sandbox.
# RUN_WRAPPER, if set, goes in front of the browser job.
set -e
here=$(cd "$(dirname "$0")/../.." && pwd)
W=${1:?work folder}; SHA=${2:?frontend commit}; PORT=${3:?port}; OUT=${4:?out folder}; shift 4
[ -d "$W/assets/$SHA" ] || { echo "no built frontend for $SHA under $W/assets"; exit 2; }
mkdir -p "$W/logs" "$OUT"
rm -rf "$W/repo/superset/static/assets"; ln -s "$W/assets/$SHA" "$W/repo/superset/static/assets"
set -a; . "$W/home/test-login.env"; set +a
(cd "$W/repo" && exec sandbox-exec -f "$here/sandbox/offline.sb" env SUPERSET_CONFIG_PATH="$W/home/superset_config.py" SUPERSET_HOME="$W/home" FLASK_APP=superset \
  "$W/venv/bin/superset" run -h 127.0.0.1 -p "$PORT" --with-threads > "$W/logs/server-$SHA.log" 2>&1) &
stop() { for p in $(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null); do kill -TERM "$p" 2>/dev/null || true; done; }
trap stop EXIT
i=0; until curl -s -o /dev/null -m 2 "http://127.0.0.1:$PORT/health"; do i=$((i+1)); [ $i -gt 120 ] && { echo "server did not start"; exit 3; }; sleep 1; done
set +e
${RUN_WRAPPER:-} /bin/sh "$here/scripts/sandboxed.sh" node "$here/src/cli.ts" run --screens "$here/demo/superset/screens.json" --base-url "http://127.0.0.1:$PORT" --setup "$here/demo/superset/setup.mjs" --out "$OUT" --concurrency 2 --quiet "$@" > "$OUT/run.log" 2>&1
code=$?
tail -4 "$OUT/run.log" | cut -c1-220
exit $code
