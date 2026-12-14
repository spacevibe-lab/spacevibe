#!/usr/bin/env bash
# Starts an isolated SpaceVibe (server + Vite web) for mock work: a fresh SPACEVIBE_HOME,
# the first free server/web port pair, no auth token. Never touches ~/.spacevibe.
# Usage: start-instance.sh <name> [--provider-home <dir>] [--cwd <dir>]
#   --provider-home  HOME for the server process, so agent detection and project import
#                    read a demo ~/.claude / ~/.codex instead of the real ones.
#   --cwd            directory the server starts in (default: an empty scratch folder).
# Prints `url=… server=… web=… state=…`; stop with stop-instance.sh <name>.
set -euo pipefail

name="${1:?usage: start-instance.sh <name> [--provider-home dir] [--cwd dir]}"
shift
provider_home=""
cwd=""
while [ $# -gt 0 ]; do
  case "$1" in
    --provider-home) provider_home="$2"; shift 2 ;;
    --cwd) cwd="$2"; shift 2 ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done

repo="$(cd "$(dirname "$0")/../../../.." && pwd)"
tmp="${TMPDIR:-/tmp}"
root="${tmp%/}/spacevibe-mock-${name}"
state="$root/state"
if [ -f "$state" ]; then
  echo "instance '$name' already has state at $state; run stop-instance.sh $name first" >&2
  exit 1
fi
mkdir -p "$root/home" "$root/logs"
[ -n "$cwd" ] || { cwd="$root/workspace"; mkdir -p "$cwd"; }

busy() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
server_port=""
for p in $(seq 3900 3999); do
  if ! busy "$p" && ! busy "$((p + 2000))"; then server_port="$p"; break; fi
done
[ -n "$server_port" ] || { echo "no free port pair in 3900-3999 / 5900-5999" >&2; exit 1; }
web_port="$((server_port + 2000))"

# SPACEVIBE_DOCUMENTS_DIR keeps chats without a project, Studio and hub folders in the scratch
# home; without it they land in the owner's real ~/Documents/SpaceVibe.
server_env=(SPACEVIBE_HOME="$root/home" SPACEVIBE_DOCUMENTS_DIR="$root/home/Documents/SpaceVibe"
  SPACEVIBE_PORT="$server_port" SPACEVIBE_MODE=web
  SPACEVIBE_NO_BROWSER=1 VITE_DEV_SERVER_URL="http://localhost:$web_port")
[ -z "$provider_home" ] || server_env+=(HOME="$provider_home")

(cd "$cwd" && env -u SPACEVIBE_AUTH_TOKEN "${server_env[@]}" \
  bun "$repo/apps/server/src/index.ts" >"$root/logs/server.log" 2>&1 & echo $! >"$root/server.pid")
(cd "$repo/apps/web" && env -u SPACEVIBE_AUTH_TOKEN PORT="$web_port" VITE_WS_URL="ws://localhost:$server_port" \
  bun run dev >"$root/logs/web.log" 2>&1 & echo $! >"$root/web.pid")

url="http://localhost:$web_port/"
for _ in $(seq 1 60); do
  if curl -s -o /dev/null -w '%{http_code}' "$url" | grep -q 200; then break; fi
  sleep 1
done
curl -s -o /dev/null -w '%{http_code}' "$url" | grep -q 200 || { echo "web did not answer on $url; see $root/logs" >&2; exit 1; }
printf 'server_port=%s\nweb_port=%s\nurl=%s\n' "$server_port" "$web_port" "$url" >"$state"
echo "url=$url server=$server_port web=$web_port state=$state"
