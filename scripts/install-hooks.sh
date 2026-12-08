#!/bin/sh
# install-hooks.sh: makes git run scripts/prepush-check.sh before every push from this checkout. Hooks are not tracked, so run it once per clone.
set -eu
top=$(git rev-parse --show-toplevel); hooks=$(git rev-parse --git-common-dir)/hooks
case "$hooks" in /*) ;; *) hooks="$top/$hooks";; esac
mkdir -p "$hooks"
[ ! -e "$hooks/pre-push" ] || grep -q 'prepush-check.sh' "$hooks/pre-push" || { echo "install-hooks: $hooks/pre-push exists and is another hook; not replaced" >&2; exit 1; }
printf '#!/bin/sh\n# Installed by scripts/install-hooks.sh. Refuses a push that holds a local path or a private word.\nexec "$(git rev-parse --show-toplevel)/scripts/prepush-check.sh"\n' > "$hooks/pre-push"
chmod +x "$hooks/pre-push"
echo "install-hooks: pre-push hook installed. Private words go in $(git rev-parse --git-common-dir)/private-words, one per line."
