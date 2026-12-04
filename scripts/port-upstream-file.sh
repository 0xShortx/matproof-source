#!/usr/bin/env bash
#
# Port one file from the upstream Comp AI repo into Matproof.
#
# Matproof has no shared git history with upstream, so a port is a file copy plus
# an import rewrite. This script pins one upstream commit for the whole port so
# that upstream commits landing mid-port cannot mix two versions of the code.
#
# Usage:
#   scripts/port-upstream-file.sh <upstream-path> [target-path] [--force]
#
# Examples:
#   scripts/port-upstream-file.sh packages/integration-platform/src/dsl/types.ts
#   scripts/port-upstream-file.sh apps/api/src/a.ts apps/api/src/b.ts --force
#
set -euo pipefail

# Pinned upstream commit for the dynamic integration platform port.
# Set on 2026-08-10. Do not bump mid-port.
UPSTREAM_SHA="2b255847891988a7fd890cd3db3b50358ac85a0f"

REPO_ROOT="$(git rev-parse --show-toplevel)"
MANIFEST="${REPO_ROOT}/scripts/upstream-port-manifest.tsv"

usage() {
  sed -n '3,16p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}

[ $# -ge 1 ] || usage

SRC=""
DST=""
FORCE="no"

for arg in "$@"; do
  case "$arg" in
    --force) FORCE="yes" ;;
    -h|--help) usage ;;
    *)
      if [ -z "$SRC" ]; then SRC="$arg"
      elif [ -z "$DST" ]; then DST="$arg"
      else echo "error: unexpected argument: $arg" >&2; exit 1
      fi
      ;;
  esac
done

[ -n "$SRC" ] || usage
[ -n "$DST" ] || DST="$SRC"

# The worktree shares the object database, so upstream refs resolve here.
if ! git cat-file -e "${UPSTREAM_SHA}^{commit}" 2>/dev/null; then
  echo "error: pinned commit ${UPSTREAM_SHA} is missing." >&2
  echo "       run: git fetch upstream" >&2
  exit 1
fi

if ! git cat-file -e "${UPSTREAM_SHA}:${SRC}" 2>/dev/null; then
  echo "error: ${SRC} does not exist at ${UPSTREAM_SHA}" >&2
  exit 1
fi

TARGET="${REPO_ROOT}/${DST}"

if [ -e "$TARGET" ] && [ "$FORCE" != "yes" ]; then
  echo "error: ${DST} already exists. Review it first, then pass --force." >&2
  echo "       diff against upstream:" >&2
  echo "       git show ${UPSTREAM_SHA}:${SRC} | diff -u ${DST} -" >&2
  exit 1
fi

mkdir -p "$(dirname "$TARGET")"

# Write the upstream blob, then rewrite the package scope.
# `git show > file` never stages, unlike `git checkout <sha> -- <file>`.
git show "${UPSTREAM_SHA}:${SRC}" \
  | sed -e "s|@comp/|@matproof/|g" \
        -e "s|'@comp'|'@matproof'|g" \
        -e "s|@trycompai/|@matproof/|g" \
  > "$TARGET"

REWRITES="$(git show "${UPSTREAM_SHA}:${SRC}" | grep -cE "@comp/|@trycompai/" || true)"
LINES="$(wc -l < "$TARGET" | tr -d ' ')"

printf '%s\t%s\t%s\t%s\n' "$UPSTREAM_SHA" "$SRC" "$DST" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$MANIFEST"

echo "ported  ${SRC}"
echo "     -> ${DST}"
echo "  lines: ${LINES}"
echo "  @comp/ imports rewritten: ${REWRITES}"
echo
echo "next: read the file. Upstream auth guards, logging, and DB clients differ from ours."
