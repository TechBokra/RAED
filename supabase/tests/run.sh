#!/usr/bin/env bash
# يشغّل الـmigrations واختبارات RLS على Postgres محلي.
# المتغيرات: PGHOST PGPORT PGUSER (الافتراضي: /tmp 54329 postgres)
set -euo pipefail
cd "$(dirname "$0")"

export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
DB="raed_test"

psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f 00_supabase_shim.sql

for f in ../migrations/*.sql; do
  echo "→ $(basename "$f")"
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"
done

status=0
for t in ./*.test.sql; do
  echo "→ $(basename "$t")"
  out="$(psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$t" 2>&1)" || status=1
  echo "$out" | grep -E "FAIL|ok -|✅|ERROR" || true
  if echo "$out" | grep -qE "FAIL|ERROR"; then status=1; fi
done
exit $status
