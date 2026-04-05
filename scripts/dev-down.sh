#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT_DIR/.run"

stop_service() {
  local name="$1"
  local pid_file="$RUN_DIR/$name.pid"

  if [[ ! -f "$pid_file" ]]; then
    echo "[skip] $name not running (no pid file)"
    return
  fi

  local pid
  pid="$(cat "$pid_file")"

  if kill -0 "$pid" >/dev/null 2>&1; then
    echo "[stop] $name (pid $pid)"
    kill "$pid" >/dev/null 2>&1 || true
    sleep 1
    if kill -0 "$pid" >/dev/null 2>&1; then
      kill -9 "$pid" >/dev/null 2>&1 || true
    fi
  else
    echo "[skip] $name process already exited"
  fi

  rm -f "$pid_file"
}

stop_service "threatsense-backend"
stop_service "threatsense-frontend"
stop_service "edutrack-backend"
stop_service "edutrack-frontend"
stop_service "python-agents"

# Fallback: if python-agents PID file is stale but process is still listening on 8001, stop all listeners.
python_agent_port_pids="$(lsof -tiTCP:8001 -sTCP:LISTEN 2>/dev/null || true)"
if [[ -n "$python_agent_port_pids" ]]; then
  while IFS= read -r pid; do
    if [[ -n "$pid" ]]; then
      echo "[stop] python-agents fallback (pid $pid on port 8001)"
      kill "$pid" >/dev/null 2>&1 || true
    fi
  done <<< "$python_agent_port_pids"
fi

echo "Done."
