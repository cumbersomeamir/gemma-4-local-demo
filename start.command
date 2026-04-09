#!/bin/zsh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

if ! lsof -ti tcp:11435 >/dev/null 2>&1; then
  open "$ROOT/serve-ollama.command"
fi

for _ in {1..30}; do
  if curl -fsS "http://127.0.0.1:11435/api/tags" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! lsof -ti tcp:4174 >/dev/null 2>&1; then
  open "$ROOT/serve-web.command"
fi

for _ in {1..30}; do
  if curl -fsS "http://127.0.0.1:4174/" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

open "http://127.0.0.1:4174/"
