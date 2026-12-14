#!/bin/zsh
cd "${0:A:h}"
if /usr/bin/curl -fsS --max-time 2 "http://127.0.0.1:5197/" 2>/dev/null | /usr/bin/grep -q "Agent Orb"; then
  open "http://127.0.0.1:5197/"
  exit 0
fi
if [[ ! -d node_modules ]]; then
  /usr/local/bin/npm install || exit 1
fi
/usr/local/bin/npm run dev &
agent_orb_pid=$!
trap 'kill "$agent_orb_pid" 2>/dev/null' EXIT INT TERM
for attempt in {1..20}; do
  if /usr/bin/curl -fsS --max-time 1 "http://127.0.0.1:5197/" >/dev/null 2>&1; then
    open "http://127.0.0.1:5197/"
    break
  fi
  sleep 1
done
wait "$agent_orb_pid"
