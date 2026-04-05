#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

install_dir() {
  local dir="$1"
  echo "[npm install] $dir"
  cd "$dir"
  npm install
}

install_dir "$ROOT_DIR/backend"
install_dir "$ROOT_DIR/frontend"
install_dir "$ROOT_DIR/target-website/backend"
install_dir "$ROOT_DIR/target-website/frontend"

echo "Bootstrap complete."
