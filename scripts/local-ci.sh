#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/.vitepress/dist"
DIST_BUDGET_MB="${DIST_BUDGET_MB:-180}"

cd "$ROOT_DIR"

echo "==> [1/5] Syntax-checking VitePress scripts"
node --check .vitepress/config.mjs .vitepress/auto-sidebar.mjs .vitepress/topics.mjs

echo "==> [2/5] Installing dependencies (if missing)"
[ -d node_modules ] || npm ci

echo "==> [3/5] Building production site (default Node heap)"
npm run docs:build

echo "==> [4/5] Verifying required outputs and exclusions"
for required in \
  "$DIST_DIR/index.html" \
  "$DIST_DIR/zh/index.html" \
  "$DIST_DIR/jp/index.html" \
  "$DIST_DIR/fr/index.html"; do
  if [ ! -f "$required" ]; then
    echo "Missing required build output: $required" >&2
    exit 1
  fi
done

for excluded in \
  "$DIST_DIR/coverletters" \
  "$DIST_DIR/examples" \
  "$DIST_DIR/README.html" \
  "$DIST_DIR/context.html" \
  "$DIST_DIR/musico"; do
  if [ -e "$excluded" ]; then
    echo "Excluded path leaked into build output: $excluded" >&2
    exit 1
  fi
done

echo "==> [5/5] Checking KaTeX errors and dist size budget (<= ${DIST_BUDGET_MB} MB)"
KATEX_ERR_FILES="$(grep -rl 'katex-error' "$DIST_DIR" --include='*.html' || true)"
if [ -n "$KATEX_ERR_FILES" ]; then
  echo "KaTeX render errors found in:" >&2
  echo "$KATEX_ERR_FILES" >&2
  exit 1
fi

DIST_MB="$(du -sm "$DIST_DIR" | awk '{print $1}')"
echo "    dist size: ${DIST_MB} MB (budget: ${DIST_BUDGET_MB} MB)"
if [ "$DIST_MB" -gt "$DIST_BUDGET_MB" ]; then
  echo "Build size (${DIST_MB} MB) exceeded budget (${DIST_BUDGET_MB} MB)." >&2
  exit 1
fi

echo "PASS: local CI succeeded (${DIST_MB} MB, 0 KaTeX errors)."
