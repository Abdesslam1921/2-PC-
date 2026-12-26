#!/bin/sh
# Trigger one protected /api/scheduled/* endpoint locally using CRON_SECRET
# read from the app env file. Never prints the secret.
#
# Usage:
#   /opt/abdou-store/deploy/cron/run-scheduled.sh forshipSync
#   /opt/abdou-store/deploy/cron/run-scheduled.sh metaAdsSync <taskUid>
set -eu

ENV_FILE="${ABDOU_ENV_FILE:-/etc/abdou-store/abdou-store.env}"
BASE_URL="${ABDOU_INTERNAL_URL:-http://127.0.0.1:3000}"
JOB="${1:-}"
EXTRA="${2:-}"

if [ ! -r "$ENV_FILE" ]; then
	echo "env file not readable: $ENV_FILE" >&2
	exit 1
fi

SECRET="$(grep -m1 '^CRON_SECRET=' "$ENV_FILE" | cut -d= -f2- | tr -d '\r"')"
if [ "${#SECRET}" -lt 16 ]; then
	echo "CRON_SECRET is missing or shorter than 16 chars in $ENV_FILE" >&2
	exit 1
fi

case "$JOB" in
	forshipSync)
		URL="$BASE_URL/api/scheduled/forshipSync"
		;;
	metaAdsSync)
		if [ -z "$EXTRA" ]; then
			echo "usage: $0 metaAdsSync <taskUid>" >&2
			exit 2
		fi
		URL="$BASE_URL/api/scheduled/metaAdsSync?taskUid=$EXTRA"
		;;
	*)
		echo "usage: $0 forshipSync | metaAdsSync <taskUid>" >&2
		exit 2
		;;
esac

curl -fsS --max-time 120 -X POST \
	-H "x-cron-secret: $SECRET" \
	"$URL" >/dev/null
