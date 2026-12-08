#!/usr/bin/env bash
# Daily backup to s3://$BACKUP_BUCKET/<date>/: the quote and snapshot archive (each file is
# named by its sha256, so the chain alone finds it), the room registry, and a dump of the
# indexer database. The database can also be rebuilt from the chain.
set -euo pipefail

BACKUP_BUCKET=${BACKUP_BUCKET:?}
DATA=${DATA_DIR:-/var/lib/noyna/data}
day=$(date -u +%F)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# The services keep writing while this runs. GNU tar exits 1 when a file changed as it read
# it, which here only means a new archive file landed (archive files are written once and
# named by their sha256; the registry and agent state are replaced by rename, so a reader
# never sees half of one). That copy is complete enough, and tomorrow's backup has the rest.
# Exit 2 is a real error and still fails the run. The .tmp halves of a rename are skipped.
rc=0
tar -czf "$tmp/data.tar.gz" --warning=no-file-changed --exclude='*.tmp' -C "$DATA" . || rc=$?
[ "$rc" -le 1 ] || exit "$rc"
sudo -u postgres pg_dump --format=custom noyna >"$tmp/noyna.pgdump"
aws s3 cp --only-show-errors "$tmp/data.tar.gz" "s3://$BACKUP_BUCKET/$day/data.tar.gz"
aws s3 cp --only-show-errors "$tmp/noyna.pgdump" "s3://$BACKUP_BUCKET/$day/noyna.pgdump"
echo "backup $day: $(du -h "$tmp/data.tar.gz" | cut -f1) data, $(du -h "$tmp/noyna.pgdump" | cut -f1) db"
