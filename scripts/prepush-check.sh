#!/bin/sh
# prepush-check.sh: refuses a push when a tracked file holds a local path or a private word.
#
# As a git pre-push hook it reads "<local ref> <local sha> <remote ref> <remote sha>" lines and checks the files of these commits:
# for a new branch, every commit no remote branch has; for an old one, every commit after the remote's. Run by hand with
# no input it checks HEAD alone. It reads tracked text files, and looks for private words in file names too: not binary files, commit messages, author names or ref names. Exit 0: nothing found. Exit 1: something found, or the check could not be made.
#
# Local paths: a home folder on macOS, Linux or Windows, and the machine's temporary folders.
# Private words: one per line in <git folder>/private-words (never tracked), or in the file PRIVATE_WORDS_FILE names. Case is ignored.
# No such file, or an empty one, is a refusal: the check never passes because it had nothing to look for.
set -u
top=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "prepush-check: not in a git checkout; refusing" >&2; exit 1; }
cd "$top" || exit 1
words=${PRIVATE_WORDS_FILE:-$(git rev-parse --git-common-dir)/private-words}
[ -f "$words" ] && grep -q '[^[:space:]]' "$words" || { echo "prepush-check: no private words in $words; refusing (write one word per line)" >&2; exit 1; }
clean=$(mktemp) || exit 1; trap 'rm -f "$clean"' EXIT
grep '[^[:space:]]' "$words" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//' > "$clean"
# The patterns are put together here so that this file does not hold them whole.
u=Users; h=home; p=private; t=tmp; v=var; f=folders
paths="/$u/[A-Za-z0-9._-]+/|/$h/[A-Za-z0-9._-]+/|/$p/$t|/$p/$v/$f|/$v/$f/|[A-Za-z]:\\\\\\\\?$u\\\\"
shas=""
zero=0000000000000000000000000000000000000000
if [ ! -t 0 ]; then while read -r _lref lsha _rref rsha; do
  case "$lsha" in ''|$zero) continue;; esac
  if [ "$rsha" = "$zero" ] || ! git cat-file -e "$rsha^{commit}" 2>/dev/null; then more=$(git rev-list "$lsha" --not --remotes) || { echo "prepush-check: could not list the commits of $lsha; refusing" >&2; exit 1; }
  else more=$(git rev-list "$rsha..$lsha") || { echo "prepush-check: could not list the commits of $lsha; refusing" >&2; exit 1; }; fi
  shas="$shas $lsha $more"
done; fi
[ -n "$shas" ] || shas=$(git rev-parse HEAD) || exit 1
shas=$(printf '%s\n' $shas | awk '!seen[$0]++')
bad=0
# git grep: 0 = found, 1 = nothing found, anything else = it could not look.
look() { out=$(git grep "$@"); st=$?; [ "$st" -le 1 ] || { echo "prepush-check: the search failed (git grep exit $st); refusing" >&2; exit 1; }; }
for s in $shas; do
  look -n -I -E -e "$paths" "$s" -- .
  [ -z "$out" ] || { echo "prepush-check: local path in a tracked file of $s:" >&2; echo "$out" | cut -c1-160 | head -40 >&2; bad=1; }
  look -n -I -i -F -f "$clean" "$s" -- .
  [ -z "$out" ] || { echo "prepush-check: private word in a tracked file of $s (file and line; the text is not shown):" >&2; echo "$out" | cut -d: -f1-3 | head -40 >&2; bad=1; }
  out=$(git ls-tree -r --name-only "$s" | grep -i -F -f "$clean" | head -20)
  [ -z "$out" ] || { echo "prepush-check: private word in a tracked file's name in $s:" >&2; echo "$out" >&2; bad=1; }
done
[ "$bad" = 0 ] || { echo "prepush-check: push refused" >&2; exit 1; }
echo "prepush-check: no local path and no private word in $(echo $shas | wc -w | tr -d ' ') commit(s)"
