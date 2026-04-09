# Gemma 4 Local Demo

A lightweight local browser demo for Gemma 4 on Mac using Ollama.

## What is included

- Static browser UI
- Local Node server
- Mac launcher scripts
- Ollama-based local chat and image input demo

Large local assets are intentionally ignored from git:

- `runtime/`
- `models/`
- `logs/`

## Setup

1. Install Ollama on macOS from the official site.
2. Pull Gemma 4 in Ollama:
   - `ollama pull gemma4`
3. Start the demo:
   - `./start.command`

## Manual run

```bash
cd "/Users/rajeevkumar/Downloads/Gemma 4"
./serve-ollama.command
./serve-web.command
```

Then open:

- `http://127.0.0.1:4174/`

## Notes

- The demo expects Ollama on your PATH by default.
- If you want a bundled local runtime instead, place `Ollama.app` under `runtime/`.
- If you want a separate local Ollama model store for this project, place models under `models/`.
