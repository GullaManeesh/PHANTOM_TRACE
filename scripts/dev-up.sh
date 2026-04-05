#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT_DIR/.run"
mkdir -p "$RUN_DIR"

PYTHON_BIN="$ROOT_DIR/.venv/bin/python"
if [[ ! -x "$PYTHON_BIN" ]]; then
  PYTHON_BIN="python3"
fi

start_service() {
  local name="$1"
  local workdir="$2"
  local command="$3"
  local pid_file="$RUN_DIR/$name.pid"
  local log_file="$RUN_DIR/$name.log"

  if [[ -f "$pid_file" ]]; then
    local existing_pid
    existing_pid="$(cat "$pid_file")"
    if kill -0 "$existing_pid" >/dev/null 2>&1; then
      echo "[skip] $name already running (pid $existing_pid)"
      return
    fi
  fi

  echo "[start] $name"
  (
    cd "$workdir"
    nohup bash -lc "$command" > "$log_file" 2>&1 &
    echo $! > "$pid_file"
  )
}

start_service "threatsense-backend" "$ROOT_DIR/backend" "npm run dev"
start_service "threatsense-frontend" "$ROOT_DIR/frontend" "npm run dev"
start_service "edutrack-backend" "$ROOT_DIR/target-website/backend" "npm run dev"
start_service "edutrack-frontend" "$ROOT_DIR/target-website/frontend" "npm run dev"

# Pre-clean port 8001 in case a previous unmanaged uvicorn process is still alive.
python_agent_pids="$(lsof -tiTCP:8001 -sTCP:LISTEN 2>/dev/null || true)"
if [[ -n "$python_agent_pids" ]]; then
  echo "[cleanup] stopping stale python-agents listeners on 8001"
  while IFS= read -r pid; do
    [[ -n "$pid" ]] && kill "$pid" >/dev/null 2>&1 || true
  done <<< "$python_agent_pids"
fi

start_service "python-agents" "$ROOT_DIR/agents" "$PYTHON_BIN -m uvicorn main:app --host 0.0.0.0 --port 8001"

echo "[seed] edutrack demo data"
(
  cd "$ROOT_DIR/target-website/backend"
  npm run -s seed >/dev/null 2>&1 || true
)

echo ""
echo "All start commands issued."
echo "Logs: $RUN_DIR/*.log"
echo "Status: $ROOT_DIR/scripts/dev-status.sh"
echo "Stop:   $ROOT_DIR/scripts/dev-down.sh"
echo ""
echo "Expected local URLs:"
echo "- ThreatSense Backend:  http://localhost:5000/health"
echo "- ThreatSense Frontend: http://localhost:5173"
echo "- EduTrack Backend:     http://localhost:4000/health"
echo "- EduTrack Frontend:    http://localhost:4001"
echo "- Python Agents:        http://localhost:8001/health"
