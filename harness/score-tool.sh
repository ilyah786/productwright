#!/bin/sh
# Runs the tool on the test set, with the network closed, and writes its results beside the checkers'.
#   harness/score-tool.sh <tool folder> <test set folder> <run folder>
# <tool folder> is a checkout of the tool at the commit being scored; its commit is written to
# <run folder>/tool-commit.txt. Two runs:
#   tool       every pair once, at the width and theme its case file names
#   tool+grid   every pair under the tool's whole default grid
# RUN_WRAPPER may name a command to run each browser run under (a machine's browser queue).
set -e
here=$(cd "$(dirname "$0")" && pwd)
TOOL=${1:?tool folder}; TS=${2:?test set folder}; RUN=${3:?run folder}; WRAP=${RUN_WRAPPER:-}
mkdir -p "$RUN/tool-runs"
(git -C "$TOOL" rev-parse HEAD 2>/dev/null || echo "not a git checkout") > "$RUN/tool-commit.txt"
rm -f "$RUN/tool-runs/case/findings.json" "$RUN/tool-runs/grid/findings.json"
cd "$TOOL"
$WRAP /bin/sh scripts/sandboxed.sh node src/cli.ts run --testset "$TS" --case-conditions --out "$RUN/tool-runs/case" --save-captures --quiet > "$RUN/tool-runs/case.log" 2>&1 || true
$WRAP /bin/sh scripts/sandboxed.sh node src/cli.ts run --testset "$TS" --out "$RUN/tool-runs/grid" --save-captures --quiet > "$RUN/tool-runs/grid.log" 2>&1 || true
node "$here/tool-results.mjs" --tool-run "$RUN/tool-runs/case" --run "$RUN" --id tool --testset "$TS"
node "$here/tool-results.mjs" --tool-run "$RUN/tool-runs/grid" --run "$RUN" --id tool+grid --testset "$TS"
