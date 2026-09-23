#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# run.sh — Start InsightIQ (backend + frontend) in a single terminal
# Usage: ./run.sh
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

# ── Colours ───────────────────────────────────────────────────────────────────
RESET='\033[0m'
BOLD='\033[1m'
CYAN='\033[1;36m'
GREEN='\033[1;32m'
YELLOW='\033[1;33m'
RED='\033[1;31m'
BLUE='\033[1;34m'

# ── Paths ─────────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
VENV_DIR="$BACKEND_DIR/.venv"

# ── PIDs ──────────────────────────────────────────────────────────────────────
BACKEND_PID=""
FRONTEND_PID=""

# ── Cleanup on exit ───────────────────────────────────────────────────────────
cleanup() {
  echo ""
  echo -e "${YELLOW}${BOLD}⏹  Shutting down InsightIQ...${RESET}"
  if [[ -n "$BACKEND_PID" ]]; then
    kill "$BACKEND_PID" 2>/dev/null || true
    echo -e "   ${RED}✗ Backend stopped${RESET}"
  fi
  if [[ -n "$FRONTEND_PID" ]]; then
    kill "$FRONTEND_PID" 2>/dev/null || true
    echo -e "   ${RED}✗ Frontend stopped${RESET}"
  fi
  echo -e "${YELLOW}${BOLD}Goodbye!${RESET}"
}
trap cleanup SIGINT SIGTERM EXIT

# ── Banner ────────────────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}${BOLD}╔══════════════════════════════════════════════════╗${RESET}"
echo -e "${CYAN}${BOLD}║           InsightIQ — Dev Server Launcher        ║${RESET}"
echo -e "${CYAN}${BOLD}╚══════════════════════════════════════════════════╝${RESET}"
echo ""

# ── Backend: venv setup ───────────────────────────────────────────────────────
echo -e "${BLUE}${BOLD}[Backend]${RESET} Checking Python virtual environment..."

# Detect stale/broken venv: the activate script must reference our own SCRIPT_DIR
if [[ -f "$VENV_DIR/bin/activate" ]]; then
  VENV_PATH_IN_ACTIVATE=$(grep -m1 "^VIRTUAL_ENV=" "$VENV_DIR/bin/activate" | cut -d'"' -f2 || true)
  if [[ "$VENV_PATH_IN_ACTIVATE" != "$VENV_DIR" ]]; then
    echo -e "${YELLOW}[Backend]${RESET} Stale venv detected (points to old path). Recreating..."
    rm -rf "$VENV_DIR"
  fi
fi

if [[ ! -d "$VENV_DIR" ]]; then
  echo -e "${BLUE}[Backend]${RESET} Creating venv..."
  python3 -m venv "$VENV_DIR"
fi

source "$VENV_DIR/bin/activate"

echo -e "${BLUE}[Backend]${RESET} Installing / verifying pip dependencies..."
pip install -q -r "$BACKEND_DIR/requirements.txt"

# ── Load .env ─────────────────────────────────────────────────────────────────
if [[ -f "$SCRIPT_DIR/.env" ]]; then
  echo -e "${BLUE}[Backend]${RESET} Loading environment variables from .env"
  set -o allexport
  source "$SCRIPT_DIR/.env"
  set +o allexport
fi

# ── Start backend ─────────────────────────────────────────────────────────────
echo -e "${GREEN}${BOLD}[Backend]${RESET} Starting FastAPI on ${BOLD}http://localhost:8000${RESET}"
(
  cd "$BACKEND_DIR"
  "$VENV_DIR/bin/uvicorn" app.main:app --host 0.0.0.0 --port 8000 --reload 2>&1 | \
    while IFS= read -r line; do echo -e "${BLUE}[Backend]${RESET}  $line"; done
) &
BACKEND_PID=$!

# ── Frontend setup ────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}[Frontend]${RESET} Installing / verifying npm packages..."
(cd "$FRONTEND_DIR" && npm install --silent)

echo -e "${GREEN}${BOLD}[Frontend]${RESET} Starting Vite on ${BOLD}http://localhost:5173${RESET}"
(
  cd "$FRONTEND_DIR"
  npm run dev 2>&1 | \
    while IFS= read -r line; do echo -e "${GREEN}[Frontend]${RESET} $line"; done
) &
FRONTEND_PID=$!

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}${BOLD}┌─────────────────────────────────────────────────┐${RESET}"
echo -e "${CYAN}${BOLD}│  ✅  Both servers are starting up               │${RESET}"
echo -e "${CYAN}${BOLD}│                                                 │${RESET}"
echo -e "${CYAN}${BOLD}│  🚀  Frontend  →  http://localhost:5173         │${RESET}"
echo -e "${CYAN}${BOLD}│  🔧  Backend   →  http://localhost:8000         │${RESET}"
echo -e "${CYAN}${BOLD}│  📖  API Docs  →  http://localhost:8000/docs    │${RESET}"
echo -e "${CYAN}${BOLD}│                                                 │${RESET}"
echo -e "${CYAN}${BOLD}│  Press Ctrl+C to stop all servers               │${RESET}"
echo -e "${CYAN}${BOLD}└─────────────────────────────────────────────────┘${RESET}"
echo ""

# ── Wait ──────────────────────────────────────────────────────────────────────
wait "$BACKEND_PID" "$FRONTEND_PID"
