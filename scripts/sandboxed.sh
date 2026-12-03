#!/bin/sh
# Runs a command with the network closed (macOS). Usage: scripts/sandboxed.sh node src/cli.ts run ...
# Nothing the command starts can reach anything but this machine. Start it before the first page load, not after.
here=$(cd "$(dirname "$0")/.." && pwd)
exec sandbox-exec -f "$here/sandbox/offline.sb" "$@"
