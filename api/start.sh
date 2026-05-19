#!/usr/bin/env bash
# Start the CLI-backed plan server on the host.
# Requires `claude` and `codex` to be available in PATH and already authenticated.
cd "$(dirname "$0")"
exec node server.js
