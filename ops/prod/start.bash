#!/usr/bin/env bash
# Production launcher: runs the Bun origin as a `bun-aot-run` .aot (compiled on the host into $HOME/.bun-aot)
# and falls back to the shared Bun JIT when the wrapper is missing. Roll back with `Environment=BUN_AOT=0`
# in a user-unit drop-in. The release ships no .env, so --no-env-file keeps the old `bun run` behaviour.
set -euo pipefail

cd -P "$HOME/current"
entry=src/server/server.ts
if command -v bun-aot-run >/dev/null 2>&1; then
  exec bun-aot-run --name email-generator --out-dir "$HOME/.bun-aot" --bun-arg --no-env-file -- "$entry"
fi
exec bun --no-env-file "$entry"
