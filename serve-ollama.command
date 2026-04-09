#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
export OLLAMA_HOST="127.0.0.1:11435"

if [[ -z "${OLLAMA_BIN:-}" ]]; then
  if command -v ollama >/dev/null 2>&1; then
    OLLAMA_BIN="$(command -v ollama)"
  elif [[ -x "$ROOT/runtime/Ollama.app/Contents/Resources/ollama" ]]; then
    OLLAMA_BIN="$ROOT/runtime/Ollama.app/Contents/Resources/ollama"
  else
    echo "ERROR: Ollama is not installed. Install Ollama first or place Ollama.app in $ROOT/runtime/." >&2
    exit 1
  fi
fi

if [[ -d "$ROOT/models" ]]; then
  export OLLAMA_MODELS="$ROOT/models"
fi

exec "$OLLAMA_BIN" serve
