#!/usr/bin/env bash
# Runs ON THE SERVER, installed in /root/deploy-wosch/slace/, outside the repository, so a merge cannot replace it.
# It is the only command the GitHub key can run. It always publishes main; changes here need a new install by hand.
set -euo pipefail
PROJECT=/root/projects/post-wosch-ads
BASE=/root/deploy-wosch/slace
exec 9>"$BASE/lock"
flock -w 1200 9 || { echo "Another deploy is still running."; exit 1; }

export GIT_SSH_COMMAND="ssh -i $BASE/github_read -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$BASE/known_hosts_github"
cd "$BASE/repo"
git fetch --quiet origin main
git checkout --quiet --force --detach origin/main
git clean -fdxq
echo "Publishing $(git log -1 --format='%h %s')"

healthy() {
  for _ in $(seq 1 45); do
    curl -fsS -m 3 -o /dev/null http://127.0.0.1:3041/api/me 2>/dev/null && return 0
    sleep 2
  done
  return 1
}

# Settings (.env) and saved data are never touched.
KEEP=(--exclude .git --exclude .github --exclude /node_modules --exclude /data --exclude '.env*' --exclude /backups --exclude /review-videos --exclude /previas --exclude /scripts)
apply() {
  rsync -a --delete "${KEEP[@]}" "$1/" "$PROJECT/" &&
    cd "$PROJECT" && npm ci --omit=dev --no-audit --no-fund --loglevel=error &&
    pm2 startOrReload ecosystem.config.cjs --update-env >/dev/null && sleep 3 && healthy
}
rsync -a --delete "${KEEP[@]}" "$PROJECT/" "$BASE/previous/"
if apply "$BASE/repo"; then
  pm2 save >/dev/null
  echo "Published."
  exit 0
fi
echo "The new version did not answer. Restoring the previous one."
apply "$BASE/previous" && echo "Previous version restored." || echo "WARNING: the previous version did not answer either."
exit 1
