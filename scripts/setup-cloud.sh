#!/usr/bin/env bash
# Lightweight, idempotent cloud session setup. Safe to run on every session start.
# Skills are committed to the repo, so nothing is downloaded here unless they are missing.
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/install-skills.mjs --check >/dev/null 2>&1 || node scripts/install-skills.mjs
# Pre-install template dependencies only when asked (keeps session start fast).
if [[ "${STUDIO_PREINSTALL:-0}" == "1" ]]; then
  for d in templates/*/ packages/asset-pipeline/; do
    [[ -f "$d/package.json" && ! -d "$d/node_modules" ]] && (cd "$d" && npm install --no-audit --no-fund >/dev/null)
  done
fi
echo "studio setup complete"
