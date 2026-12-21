#!/usr/bin/env bash
set -euo pipefail

# Origin deploy for the prodctl bare app email-generator (`bun run deploy:origin`).
# Ships committed HEAD as a git archive plus .prodctl-sha and .prodctl-commit-count,
# which prodctl info reads. The prodctl client alone writes only .prodctl-sha.
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." >/dev/null 2>&1 && pwd)"
APP=email-generator
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
ARCHIVE="$WORK_DIR/$APP.tar"

for command in git ssh tar; do
  command -v "$command" >/dev/null 2>&1 || { echo "error: $command is required" >&2; exit 1; }
done
sha="$(git -C "$REPO_DIR" rev-parse --verify HEAD)"
if [[ -n "$(git -C "$REPO_DIR" status --porcelain)" ]]; then
  echo "error: working tree is dirty; commit changes before deploying origin" >&2
  exit 1
fi
git -C "$REPO_DIR" archive --format=tar HEAD -o "$ARCHIVE"
printf '%s\n' "$sha" >"$WORK_DIR/.prodctl-sha"
git -C "$REPO_DIR" rev-list --count HEAD >"$WORK_DIR/.prodctl-commit-count"
tar -rf "$ARCHIVE" -C "$WORK_DIR" .prodctl-sha .prodctl-commit-count
entries="$(tar -tf "$ARCHIVE")"
for required in ops/prod/prodctl.json ops/prod/systemd/email-generator.service src/server/server.ts; do
  grep -Fxq -- "$required" <<<"$entries" || { echo "error: $required missing from deployment archive" >&2; exit 1; }
done
ssh -o BatchMode=yes -o IdentitiesOnly=yes contentoren-prodctl deploy "$APP" <"$ARCHIVE"
