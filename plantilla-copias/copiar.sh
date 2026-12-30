#!/usr/bin/env bash
# Exporta la base de datos y las cuentas, lo cifra y deja copia.age. Sin cifrar no se guarda ni se enseña nada.
set -euo pipefail
umask 077
# La versión tiene que ser igual o mayor que la del servidor. Si Supabase sube de versión, cambia esta línea.
IMAGEN='postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325'
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
export PGPORT=5432 PGDATABASE=postgres PGSSLMODE=verify-full PGSSLROOTCERT=/ca.crt PGCONNECT_TIMEOUT=20
pg() {
  docker run --rm -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE -e PGSSLMODE -e PGSSLROOTCERT -e PGCONNECT_TIMEOUT \
    -v "$PWD/supabase-ca.crt:/ca.crt:ro" "$IMAGEN" "$@"
}
docker pull -q "$IMAGEN" > /dev/null

pg pg_dump --schema-only --no-owner -n public -n privado -n auth > "$T/esquema.sql"
pg pg_dump --data-only --no-owner --column-inserts --rows-per-insert=200 \
  -t 'public.*' -t 'privado.*' -t auth.users -t auth.identities -t auth.mfa_factors > "$T/datos.sql"
pg psql -XAtc "select coalesce(json_agg(json_build_object('version', version, 'name', name, 'statements', statements) order by version), '[]') from supabase_migrations.schema_migrations" > "$T/migraciones.json"
cuentas=$(pg psql -XAtc 'select count(*) from auth.users')

# Una copia vacía o a medias es peor que ninguna: mejor que falle y se vea.
[ "$cuentas" -ge 1 ] || { echo 'Sin cuentas: no se guarda.'; exit 1; }
grep -q '^INSERT INTO auth.users ' "$T/datos.sql" || { echo 'Faltan las cuentas: no se guarda.'; exit 1; }
grep -q 'CREATE TABLE public.eventos ' "$T/esquema.sql" || { echo 'Falta el esquema: no se guarda.'; exit 1; }
jq -e 'length >= 1' "$T/migraciones.json" > /dev/null || { echo 'Faltan las migraciones: no se guarda.'; exit 1; }
for f in esquema datos; do tail -n 8 "$T/$f.sql" | grep -q 'PostgreSQL database dump complete' || { echo "$f está a medias: no se guarda."; exit 1; }; done

jq -n --arg creada "$(date -u +%Y-%m-%dT%H:%M:%SZ)" --argjson cuentas "$cuentas" --slurpfile m "$T/migraciones.json" --rawfile esquema "$T/esquema.sql" --rawfile datos "$T/datos.sql" \
  '{formato: 1, creada: $creada, cuentas: $cuentas, migraciones: $m[0], esquema: $esquema, datos: $datos}' | gzip -9 | age -r "$CLAVE_PUBLICA_AGE" > copia.age

nueva=$(stat -c %s copia.age)
[ "$nueva" -ge 2000 ] && [ "$(head -c 21 copia.age)" = 'age-encryption.org/v1' ] || { echo 'El archivo cifrado no es válido: no se guarda.'; exit 1; }
ultima=$(gh release view --json assets --jq '.assets[0].size // 0' 2> /dev/null || echo 0)
if [ "$ACEPTAR_MENOR" != true ] && [ $((nueva * 2)) -lt "$ultima" ]; then
  echo "Ocupa $nueva bytes y la anterior $ultima. Si es normal, lánzala a mano y marca la casilla."; exit 1
fi
echo "Copia lista: $nueva bytes cifrados."
