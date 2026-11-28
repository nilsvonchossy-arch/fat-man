#!/bin/bash
# Laeuft IM bwrap-Kaefig einer Gemini-Rolle (aus gemini-rolle.sh): verbindet 127.0.0.1:$FM_PROXY_PORT mit der Netz-Liste
# ausserhalb (Unix-Socket) und startet dann Gemini. Aufruf: gemini-innen.sh <gemini-pfad> [gemini-argumente...]
set -u
: "${FM_PROXY_PORT:?}" "${FM_PROXY_SOCKET:?}"
socat "TCP-LISTEN:$FM_PROXY_PORT,bind=127.0.0.1,fork,reuseaddr" "UNIX-CONNECT:$FM_PROXY_SOCKET" 2>/dev/null &
for _ in $(seq 50); do
  (exec 3<>"/dev/tcp/127.0.0.1/$FM_PROXY_PORT") 2>/dev/null && break
  sleep 0.1
done
GEMINI="$1"; shift
exec "$GEMINI" "$@"
