#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT_DIR/.run"

show_service() {
  local name="$1"
  local pid_file="$RUN_DIR/$name.pid"

  if [[ -f "$pid_file" ]]; then
    local pid
    pid="$(cat "$pid_file")"
    if kill -0 "$pid" >/dev/null 2>&1; then
      echo "$name: running (pid $pid)"
    else
      echo "$name: stale pid file (pid $pid not running)"
    fi
  else
    echo "$name: stopped"
  fi
}

show_service "threatsense-backend"
show_service "threatsense-frontend"
show_service "edutrack-backend"
show_service "edutrack-frontend"
show_service "python-agents"

if lsof -tiTCP:8001 -sTCP:LISTEN >/dev/null 2>&1; then
  python_agent_pid="$(lsof -tiTCP:8001 -sTCP:LISTEN | head -n1)"
  echo "python-agents-port-check: listening on 8001 (pid $python_agent_pid)"
fi

echo ""
echo "Health checks (if services are up):"
curl -sS http://localhost:5000/health || true
echo ""
curl -sS http://localhost:4000/health || true
echo ""
curl -sS http://localhost:8001/health || true
echo ""
