#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
export PORT="4174"
export OLLAMA_BASE_URL="http://127.0.0.1:11435"
exec node "$ROOT/server.mjs"
