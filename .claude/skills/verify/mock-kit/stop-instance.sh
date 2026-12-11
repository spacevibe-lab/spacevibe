#!/usr/bin/env bash
# Stops an instance started by start-instance.sh <name> and removes its scratch home.
# Only kills processes listening on the ports recorded for that name.
set -euo pipefail

name="${1:?usage: stop-instance.sh <name> [--keep]}"
tmp="${TMPDIR:-/tmp}"
root="${tmp%/}/spacevibe-mock-${name}"
state="$root/state"
[ -f "$state" ] || { echo "no instance '$name' ($state missing)" >&2; exit 1; }
# shellcheck disable=SC1090
. "$state"
for port in "$server_port" "$web_port"; do
  for pid in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do kill "$pid" 2>/dev/null || true; done
done
sleep 1
for port in "$server_port" "$web_port"; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then echo "port $port still in use" >&2; exit 1; fi
done
if [ "${2:-}" = "--keep" ]; then rm -f "$state"; else rm -rf "$root"; fi
echo "stopped '$name' (ports $server_port, $web_port)"
