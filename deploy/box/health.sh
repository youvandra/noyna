#!/usr/bin/env bash
# Writes /var/www/noyna/health.json from the state of every Noyna service unit.
# "ok" is true only when all of them are active and the last daily backup did not fail.
# An uptime monitor checks for "ok":true.
set -euo pipefail

SERVICES=(keeper rollover resolver crank agents indexer api bot)
ok=true
units="{}"
for s in "${SERVICES[@]}"; do
  state=$(systemctl is-active "noyna@$s" || true)
  [ "$state" = active ] || ok=false
  units=$(jq -c --arg k "$s" --arg v "$state" '. + {($k): $v}' <<<"$units")
done
# The daily backup is a oneshot, so it is never "active": report "failed" when its last run
# failed and "ok" otherwise. A failed backup turns "ok" false until the next run succeeds.
backup=ok
systemctl is-failed --quiet noyna-backup.service && backup=failed && ok=false
units=$(jq -c --arg v "$backup" '. + {backup: $v}' <<<"$units")
jq -n --argjson ok "$ok" --argjson units "$units" --arg at "$(date -u +%FT%TZ)" \
  '{ok: $ok, units: $units, at: $at}' >/var/www/noyna/health.json.new
mv /var/www/noyna/health.json.new /var/www/noyna/health.json
