#!/usr/bin/env bash
# يشغّل الـmigrations واختبارات RLS على Postgres محلي، وكل ملف اختبار على قاعدة جديدة (عزل كامل).
# المتغيرات: PGHOST PGPORT PGUSER (الافتراضي: /tmp 54329 postgres)
set -euo pipefail
cd "$(dirname "$0")"

export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
DB="raed_test"

setup_db() {
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB" 2>/dev/null
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f 00_supabase_shim.sql
  for f in ../migrations/*.sql; do
    psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$f"
  done
  psql -v ON_ERROR_STOP=1 -q -d "$DB" -f helpers.sql
}

status=0
for t in ./*.test.sql; do
  echo "→ $(basename "$t")"
  setup_db || { echo "FAIL: تعذّر تجهيز القاعدة (migration فاشلة؟)"; exit 1; }
  out="$(psql -v ON_ERROR_STOP=1 -q -d "$DB" -f "$t" 2>&1)" || status=1
  echo "$out" | grep -E "FAIL|ok -|✅|ERROR" || true
  if echo "$out" | grep -qE "FAIL|ERROR"; then status=1; fi
done
exit $status
