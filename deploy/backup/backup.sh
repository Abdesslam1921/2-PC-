#!/usr/bin/env bash
# Off-server backup: MySQL logical dump + file_storage archive.
#
# Config (env or /etc/abdou-store/backup.env, root-only 0600):
#   BACKUP_REMOTE=backup@backup.example.com:/srv/backups/abdou-store
#   BACKUP_RETENTION_DAYS=14
#   BACKUP_DIR=/var/backups/abdou-store
#   APP_DIR=/opt/abdou-store
#   APP_ENV_FILE=/etc/abdou-store/abdou-store.env
#
# Requires: node, gzip, tar, sha256sum, rsync, ssh (key-based auth).
# The remote directory gets one folder per UTC timestamp containing:
#   db-<stamp>.sql.gz, db-<stamp>.manifest.json,
#   file_storage-<stamp>.tar.gz, storage-<stamp>.manifest.json, SHA256SUMS
# Credentials (DB URL, SSH) are never printed.
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/opt/abdou-store}"
APP_ENV_FILE="${APP_ENV_FILE:-/etc/abdou-store/abdou-store.env}"
BACKUP_ENV_FILE="${BACKUP_ENV_FILE:-/etc/abdou-store/backup.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/abdou-store}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
LOCK_FILE="${LOCK_FILE:-/run/lock/abdou-store-backup.lock}"

if [ -r "$BACKUP_ENV_FILE" ]; then
	set -a
	# shellcheck disable=SC1090
	. "$BACKUP_ENV_FILE"
	set +a
fi

if [ -z "${BACKUP_REMOTE:-}" ]; then
	echo "[backup] BACKUP_REMOTE is required (e.g. backup@host:/srv/backups/abdou-store)" >&2
	exit 1
fi
case "$BACKUP_REMOTE" in
	*:/*) ;;
	*)
		echo "[backup] BACKUP_REMOTE must look like user@host:/absolute/path" >&2
		exit 1
		;;
esac
REMOTE_HOST="${BACKUP_REMOTE%%:*}"
REMOTE_PATH="${BACKUP_REMOTE#*:}"
case "$REMOTE_HOST" in
	""|*" "*|*"'"*|*$'\t'*)
		echo "[backup] invalid remote host" >&2
		exit 1
		;;
esac
case "$REMOTE_PATH" in
	/*) ;;
	*)
		echo "[backup] remote path must be absolute" >&2
		exit 1
		;;
esac
case "$REMOTE_PATH" in
	*" "*|*"'"*|*$'\t'*|*$'\n'*)
		echo "[backup] invalid remote path" >&2
		exit 1
		;;
esac
case "$BACKUP_RETENTION_DAYS" in
	""|*[!0-9]*)
		echo "[backup] BACKUP_RETENTION_DAYS must be a non-negative integer" >&2
		exit 1
		;;
esac

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
STAGE="$BACKUP_DIR/$STAMP"
mkdir -p "$STAGE" "$(dirname "$LOCK_FILE")"
exec 9>"$LOCK_FILE"
if command -v flock >/dev/null 2>&1; then
	flock -n 9 || {
		echo "[backup] another backup is already running; skipping"
		exit 0
	}
fi

echo "[backup] start $STAMP"
node "$APP_DIR/scripts/db-backup.mjs" \
	--env-file "$APP_ENV_FILE" \
	--out-dir "$STAGE" \
	--name "db-$STAMP"
gzip -9 "$STAGE/db-$STAMP.sql"

mkdir -p "$APP_DIR/file_storage"
tar -czf "$STAGE/file_storage-$STAMP.tar.gz" -C "$APP_DIR" file_storage
STORAGE_FILES="$(find "$APP_DIR/file_storage" -type f | wc -l | tr -d ' ')"
STORAGE_BYTES="$(find "$APP_DIR/file_storage" -type f -printf '%s\n' | awk '{s+=$1} END {printf "%d", s+0}')"
printf '{"files":%s,"bytes":%s}\n' "$STORAGE_FILES" "$STORAGE_BYTES" > "$STAGE/storage-$STAMP.manifest.json"

(
	cd "$STAGE"
	sha256sum db-"$STAMP".sql.gz db-"$STAMP".manifest.json \
		file_storage-"$STAMP".tar.gz storage-"$STAMP".manifest.json > SHA256SUMS
)

echo "[backup] copying to $REMOTE_HOST:$REMOTE_PATH/$STAMP"
ssh "$REMOTE_HOST" "mkdir -p '$REMOTE_PATH/$STAMP'"
rsync -a --partial --chmod=D700,F600 "$STAGE"/ "$REMOTE_HOST:$REMOTE_PATH/$STAMP/"
ssh "$REMOTE_HOST" "cd '$REMOTE_PATH/$STAMP' && sha256sum -c SHA256SUMS"

if [ "$BACKUP_RETENTION_DAYS" -gt 0 ]; then
	find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +"$BACKUP_RETENTION_DAYS" -exec rm -rf -- {} +
	ssh "$REMOTE_HOST" "find '$REMOTE_PATH' -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +$BACKUP_RETENTION_DAYS -exec rm -rf -- {} +"
fi

echo "[backup] done $STAMP db_rows=$(node -e 'const m=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(m.totalRows)' "$STAGE/db-$STAMP.manifest.json") files=$STORAGE_FILES bytes=$STORAGE_BYTES"
