#!/bin/sh
# Installs the checkers into a folder outside the repository.
#   checkers/install.sh <tools folder>
# Needs the network (npm registry; the code host for one npm dependency and the two Python checkers;
# the Python package index). No install script of any package is run. Nothing is installed globally.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
tools=${1:?usage: install.sh <tools folder>}
mkdir -p "$tools"
tools=$(cd "$tools" && pwd)

cp "$here/package.json" "$here/package-lock.json" "$tools/"
(cd "$tools" && PUPPETEER_SKIP_DOWNLOAD=1 PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --ignore-scripts --no-audit --no-fund)

py="$tools/python"
mkdir -p "$py"
python3 -I - "$here/python-sources.json" <<'PY' > "$py/sources.list"
import json, sys
for name, src in json.load(open(sys.argv[1])).items():
    print(name, src["repository"], src["commit"])
PY
while read -r name repo commit; do
  if [ ! -d "$py/$name/.git" ]; then git clone -q "$repo" "$py/$name"; fi
  git -C "$py/$name" checkout -q "$commit"
  [ "$(git -C "$py/$name" rev-parse HEAD)" = "$commit" ] || { echo "$name is not at $commit" >&2; exit 1; }
done < "$py/sources.list"
rm "$py/sources.list"
cp "$here/python-sources.json" "$py/sources.json"

[ -x "$py/venv/bin/python" ] || python3 -I -m venv "$py/venv"
"$py/venv/bin/python" -I -m pip install -q --only-binary :all: -r "$here/python-requirements.txt"
echo "installed into $tools"
