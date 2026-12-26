#!/usr/bin/env bash
# Restore drill: verify the newest (or a given) backup.
#
#  1) pulls from BACKUP_REMOTE when RESTORE_FROM_REMOTE=1 or the local copy is absent,
#  2) verifies SHA256SUMS,
#  3) restores the DB dump into a scratch database (then drops it) and compares
#     each table's row count against the manifest captured at backup time,
#  4) extracts file_storage-<stamp>.tar.gz into a temp dir and verifies the
#     file count / byte count against storage-<stamp>.manifest.json.
#
# Usage:
#   RESTORE_ADMIN_URL='mysql://root:...@127.0.0.1:3306/mysql' \
#     /opt/abdou-store/deploy/backup/restore-drill.sh [TIMESTAMP]
#   RESTORE_FROM_REMOTE=1 RESTORE_ADMIN_URL='...' \
#     /opt/abdou-store/deploy/backup/restore-drill.sh
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/opt/abdou-store}"
APP_ENV_FILE="${APP_ENV_FILE:-/etc/abdou-store/abdou-store.env}"
BACKUP_ENV_FILE="${BACKUP_ENV_FILE:-/etc/abdou-store/backup.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/abdou-store}"

if [ -r "$BACKUP_ENV_FILE" ]; then
	set -a
	# shellcheck disable=SC1090
	. "$BACKUP_ENV_FILE"
	set +a
fi

STAMP="${1:-}"
if [ -z "$STAMP" ]; then
	STAMP="$(find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*' 2>/dev/null | sort | tail -n 1 | xargs -r basename)"
fi
if [ -z "$STAMP" ]; then
	echo "[drill] no backup found in $BACKUP_DIR" >&2
	exit 1
fi
case "$STAMP" in
	*[!0-9A-Za-z_-]*)
		echo "[drill] invalid backup stamp: $STAMP" >&2
		exit 1
		;;
esac

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

SRC_DIR="$BACKUP_DIR/$STAMP"
if [ "${RESTORE_FROM_REMOTE:-0}" = "1" ] || [ ! -d "$SRC_DIR" ]; then
	if [ -z "${BACKUP_REMOTE:-}" ]; then
		echo "[drill] local backup missing and BACKUP_REMOTE is not set" >&2
		exit 1
	fi
	case "$BACKUP_REMOTE" in
		*:/*) ;;
		*)
			echo "[drill] BACKUP_REMOTE must look like user@host:/absolute/path" >&2
			exit 1
			;;
	esac
	REMOTE_HOST="${BACKUP_REMOTE%%:*}"
	REMOTE_PATH="${BACKUP_REMOTE#*:}"
	mkdir -p "$BACKUP_DIR"
	echo "[drill] fetching $STAMP from $REMOTE_HOST:$REMOTE_PATH/$STAMP"
	rsync -a "$REMOTE_HOST:$REMOTE_PATH/$STAMP/" "$SRC_DIR/"
fi

echo "[drill] verifying checksums in $SRC_DIR"
(
	cd "$SRC_DIR"
	sha256sum -c SHA256SUMS
)

DB_FILE="$SRC_DIR/db-$STAMP.sql.gz"
DB_MANIFEST="$SRC_DIR/db-$STAMP.manifest.json"
TAR_FILE="$SRC_DIR/file_storage-$STAMP.tar.gz"
STORAGE_MANIFEST="$SRC_DIR/storage-$STAMP.manifest.json"
for file in "$DB_FILE" "$DB_MANIFEST" "$TAR_FILE" "$STORAGE_MANIFEST"; do
	if [ ! -f "$file" ]; then
		echo "[drill] missing backup file: $file" >&2
		exit 1
	fi
done

echo "[drill] restoring database into a scratch database"
node "$APP_DIR/scripts/db-restore-check.mjs" "$DB_FILE" \
	--manifest "$DB_MANIFEST" \
	--env-file "$APP_ENV_FILE"

echo "[drill] extracting file_storage archive"
tar -tzf "$TAR_FILE" >/dev/null
tar -xzf "$TAR_FILE" -C "$TMP_DIR"
if [ ! -d "$TMP_DIR/file_storage" ]; then
	echo "[drill] archive did not contain file_storage/" >&2
	exit 1
fi
RESTORED_FILES="$(find "$TMP_DIR/file_storage" -type f | wc -l | tr -d ' ')"
RESTORED_BYTES="$(find "$TMP_DIR/file_storage" -type f -printf '%s\n' | awk '{s+=$1} END {printf "%d", s+0}')"
EXPECTED_FILES="$(node -e 'const m=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(m.files)' "$STORAGE_MANIFEST")"
EXPECTED_BYTES="$(node -e 'const m=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(m.bytes)' "$STORAGE_MANIFEST")"
if [ "$RESTORED_FILES" != "$EXPECTED_FILES" ] || [ "$RESTORED_BYTES" != "$EXPECTED_BYTES" ]; then
	echo "[drill] file_storage mismatch: got files=$RESTORED_FILES bytes=$RESTORED_BYTES expected files=$EXPECTED_FILES bytes=$EXPECTED_BYTES" >&2
	exit 2
fi

echo "[drill] RESTORE DRILL PASS: stamp=$STAMP database=verified file_storage=verified files=$RESTORED_FILES bytes=$RESTORED_BYTES"
