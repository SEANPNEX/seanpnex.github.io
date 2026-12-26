#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/.vitepress/dist"

SKIP_CI=false
DRY_RUN=false

for arg in "$@"; do
  case "$arg" in
    --skip-ci) SKIP_CI=true ;;
    --dry-run) DRY_RUN=true ;;
    -h|--help)
      echo "Usage: ./scripts/deploy.sh [--skip-ci] [--dry-run]"
      echo "Reads DEPLOY_VM, DEPLOY_ZONE, REMOTE_DIR, and optional GCLOUD_BIN from .deploy.env or environment."
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

if [ -f "$ROOT_DIR/.deploy.env" ]; then
  # shellcheck disable=SC1091
  set -a
  source "$ROOT_DIR/.deploy.env"
  set +a
fi

: "${DEPLOY_VM:?DEPLOY_VM is required (set in .deploy.env or environment)}"
: "${DEPLOY_ZONE:?DEPLOY_ZONE is required (set in .deploy.env or environment)}"
: "${REMOTE_DIR:?REMOTE_DIR is required (set in .deploy.env or environment)}"
GCLOUD_BIN="${GCLOUD_BIN:-gcloud}"

if [ "$SKIP_CI" = false ]; then
  "$ROOT_DIR/scripts/local-ci.sh"
fi

if [ ! -d "$DIST_DIR" ]; then
  echo "Error: $DIST_DIR does not exist. Run ./scripts/local-ci.sh first." >&2
  exit 1
fi

if [ "$DRY_RUN" = true ]; then
  echo "DRY RUN deploy plan:"
  echo "  Source:  $DIST_DIR"
  echo "  GCloud:  $GCLOUD_BIN"
  echo "  Target:  $DEPLOY_VM (zone: $DEPLOY_ZONE)"
  echo "  Remote:  $REMOTE_DIR (atomic swap as sean:caddy, mode 2750)"
  exit 0
fi

TARBALL="$(mktemp /tmp/seanpnex-site.XXXXXX.tar.gz)"
REMOTE_TARBALL="/tmp/$(basename "$TARBALL")"
trap 'rm -f "$TARBALL"' EXIT

echo "==> Packaging $DIST_DIR"
COPYFILE_DISABLE=1 tar -czf "$TARBALL" --exclude='.DS_Store' --exclude='._*' -C "$DIST_DIR" .

echo "==> Uploading tarball to $DEPLOY_VM:$REMOTE_TARBALL"
"$GCLOUD_BIN" compute scp "$TARBALL" "$DEPLOY_VM:$REMOTE_TARBALL" --zone="$DEPLOY_ZONE" --quiet

echo "==> Performing atomic swap on $REMOTE_DIR"
"$GCLOUD_BIN" compute ssh "$DEPLOY_VM" --zone="$DEPLOY_ZONE" --quiet --command="\
sudo install -d -o sean -g caddy -m 2750 '${REMOTE_DIR}.new' && \
tar -xzf '${REMOTE_TARBALL}' -C '${REMOTE_DIR}.new' && \
rm -f '${REMOTE_TARBALL}' && \
sudo chown -R sean:caddy '${REMOTE_DIR}.new' && \
sudo chmod 2750 '${REMOTE_DIR}.new' && \
sudo chmod -R g+rX,o-rwx '${REMOTE_DIR}.new' && \
if [ -d '${REMOTE_DIR}' ]; then sudo mv '${REMOTE_DIR}' '${REMOTE_DIR}.prev'; fi && \
sudo mv '${REMOTE_DIR}.new' '${REMOTE_DIR}' && \
sudo rm -rf '${REMOTE_DIR}.prev'"

echo "PASS: Deployed $DIST_DIR to $DEPLOY_VM:$REMOTE_DIR"
