#!/usr/bin/env bash
# يشغّل Postgres 16 مؤقتًا للاختبار المحلي (socket في /tmp، المنفذ 54329). للبيئات التي فيها postgresql-16.
set -euo pipefail
BIN=/usr/lib/postgresql/16/bin
DIR=/tmp/pgdata/raed
if psql -h /tmp -p 54329 -U postgres -d postgres -c 'select 1' >/dev/null 2>&1; then echo "already running"; exit 0; fi
mkdir -p /tmp/pgdata && chown postgres /tmp/pgdata
[ -d "$DIR" ] || su postgres -c "$BIN/initdb -D $DIR -A trust -E UTF8 >/dev/null"
su postgres -c "$BIN/pg_ctl -D $DIR -o '-p 54329 -k /tmp' -l /tmp/pgdata/raed.log start" >/dev/null
sleep 2
echo "started"
