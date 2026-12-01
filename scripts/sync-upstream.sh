#!/usr/bin/env bash
set -euo pipefail

CMD="${1:-check}"

case "$CMD" in
  check)
    echo "-> Fetching upstream..."
    git fetch upstream --tags
    git branch -f upstream-sync upstream/main >/dev/null
    git push origin upstream-sync
    echo
    echo "=== Upstream commits not yet in main ==="
    git log --oneline --stat main..upstream/main
    ;;
  cherry)
    SHA="${2:-}"
    if [[ -z "$SHA" ]]; then
      echo "Usage: $0 cherry <commit-sha>" >&2
      exit 1
    fi
    git cherry-pick "$SHA" || {
      echo
      echo "Conflict occurred. Resolve conflicts, then run:"
      echo "  git cherry-pick --continue"
      echo "Or abort with:"
      echo "  git cherry-pick --abort"
      exit 1
    }
    ;;
  merge)
    BRANCH="merge/upstream-$(date +%Y%m%d)"
    git fetch upstream --tags
    git branch -f upstream-sync upstream/main >/dev/null
    git checkout -b "$BRANCH" main
    echo "-> Created $BRANCH from main. Merging upstream/main..."
    git merge --no-ff upstream/main || {
      echo
      echo "Merge conflicts on $BRANCH (main is untouched)."
      echo "Resolve conflicts, run tests, then merge $BRANCH into main."
      exit 1
    }
    ;;
  *)
    echo "Usage: $0 {check|cherry <sha>|merge}" >&2
    exit 1
    ;;
esac
