#!/usr/bin/env bash
# Pruebas de la base de la tienda (triggers, idempotencia, integridad y permisos por rol).
# Corren contra el stack LOCAL dentro de una transacción que se deshace: no dejan nada.
#   bash supabase/verificar-tienda.sh
set -u
cd "$(dirname "$0")/.."
C=supabase_db_matukana-local
docker ps --format '{{.Names}}' | grep -qx "$C" || { echo "No está corriendo el stack local (npm run stack:up)."; exit 2; }
docker exec -i "$C" psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/tienda.test.sql 2>&1 \
  | sed -E 's/^psql:[^ ]+ NOTICE:  ?//; /^(BEGIN|ROLLBACK|CREATE FUNCTION|SET|RESET|DO)$/d; /^ *debe_fallar *$/d; /^ *$/d; /^-+$/d; /^\(1 row\)$/d'
exit "${PIPESTATUS[0]}"
