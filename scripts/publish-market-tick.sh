#!/usr/bin/env bash
# Run only in the disposable Actions checkout. Retry from the latest main
# after either a fetch failure, invalid batch or non-fast-forward push.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_REF:-}" == refs/heads/main ]] || exit 2

publish_tick() {
  git fetch --no-tags --depth=1 origin refs/heads/main || return 1
  git restore --staged --worktree -- public/data/top-coins*.json || return 1
  git checkout --detach FETCH_HEAD || return 1
  node scripts/generate-top-coins-snapshot.mjs || return 1
  git add -- public/data/top-coins*.json || return 1
  if git diff --cached --quiet; then
    echo "Exchange batch already published"
    return 0
  fi
  git commit -m "chore(data): update top coins snapshot" || return 1
  git push origin HEAD:refs/heads/main
}

for attempt in 1 2 3 4; do
  echo "Snapshot attempt ${attempt}/4"
  if publish_tick; then exit 0; fi
  if [[ "$attempt" -lt 4 ]]; then sleep $((attempt * 2)); fi
done
exit 1
