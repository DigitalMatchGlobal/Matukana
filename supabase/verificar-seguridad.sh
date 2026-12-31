#!/usr/bin/env bash
# Prueba de humo de seguridad contra el stack LOCAL (nunca contra producción).
# Verifica que la réplica local cierra lo mismo que producción: el visitante lee el
# catálogo y manda consultas, pero no escribe nada; el admin logueado sí.
#
# Uso:  bash supabase/verificar-seguridad.sh      (con `supabase start` corriendo)
# Sale con código 1 si algún punto falla. Limpia todo lo que crea.
set -u
cd "$(dirname "$0")/.."

eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
[ -z "${API_URL:-}" ] && { echo "No hay stack local corriendo (supabase start)."; exit 2; }
case "$API_URL" in *127.0.0.1*|*localhost*) ;; *) echo "API_URL no es local ($API_URL). Me niego a seguir."; exit 2;; esac

R="$API_URL/rest/v1"; NIL="00000000-0000-0000-0000-000000000000"
ok=0; mal=0
verifica() {  # descripción · esperados (separados por /) · obtenido
  if [[ "/$2/" == *"/$3/"* ]]; then ok=$((ok+1)); printf "  ✓ %-52s %s\n" "$1" "$3"
  else mal=$((mal+1)); printf "  ✗ %-52s obtuvo %s, esperaba %s\n" "$1" "$3" "$2"; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
ANON=(-H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" -H "Content-Type: application/json")

PNG=$(mktemp); python3 - "$PNG" <<'PY'
import struct, zlib, sys
w = h = 8
raw = b''.join(b'\x00' + b'\xff\xff\xff' * w for _ in range(h))
c = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
open(sys.argv[1], 'wb').write(b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw)) + c(b'IEND', b''))
PY

echo "Visitante anónimo"
verifica "leer el catálogo (products)"        200     "$(code "$R/products?limit=1" "${ANON[@]}")"
verifica "leer therapies"                     200     "$(code "$R/therapies?limit=1" "${ANON[@]}")"
verifica "leer inquiries"                     401/403 "$(code "$R/inquiries?limit=1" "${ANON[@]}")"
verifica "mandar una consulta"                201     "$(code -X POST "$R/inquiries" "${ANON[@]}" -d '{"type":"product","item_name":"__prueba_seguridad__","status":"new"}')"
verifica "BORRAR productos"                   401/403 "$(code -X DELETE "$R/products?id=eq.$NIL" "${ANON[@]}")"
verifica "MODIFICAR productos"                401/403 "$(code -X PATCH "$R/products?id=eq.$NIL" "${ANON[@]}" -d '{"name":"x"}')"
verifica "CREAR un producto"                  401/403 "$(code -X POST "$R/products" "${ANON[@]}" -d '{"name":"x","description":"x","use_text":"x","price":"1"}')"
verifica "leer PEDIDOS (orders)"              401/403 "$(code "$R/orders?limit=1" "${ANON[@]}")"
verifica "leer ítems de pedidos"              401/403 "$(code "$R/order_items?limit=1" "${ANON[@]}")"
verifica "CREAR un pedido directo"            401/403 "$(code -X POST "$R/orders" "${ANON[@]}" -d '{"order_number":"MTK-HACK","customer_name":"x","customer_email":"x@x","customer_phone":"1","delivery_method":"pickup","subtotal":1,"total":1}')"
verifica "llamar create_order_transactional"  401/403/404 "$(code -X POST "$R/rpc/create_order_transactional" "${ANON[@]}" -d '{"p_order":{},"p_items":[]}')"
verifica "subir un archivo a Storage"         400/401/403 "$(code -X POST "$API_URL/storage/v1/object/media/_t/a.png" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" -H 'Content-Type: image/png' --data-binary @"$PNG")"

echo "Admin logueado (usuario de prueba local)"
curl -s -o /dev/null -X POST "$API_URL/auth/v1/admin/users" -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json" -d '{"email":"dev@matukana.local","password":"dev-local-123456","email_confirm":true}'
TOKEN=$(curl -s -X POST "$API_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" -H "Content-Type: application/json" -d '{"email":"dev@matukana.local","password":"dev-local-123456"}' | python3 -c "import json,sys;print(json.load(sys.stdin).get('access_token',''))")
verifica "iniciar sesión"                     si      "$([ -n "$TOKEN" ] && echo si || echo no)"
ADM=(-H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -H "Prefer: return=representation")
verifica "leer inquiries"                     200     "$(code "$R/inquiries?limit=1" "${ADM[@]}")"
ID=$(curl -s -X POST "$R/products" "${ADM[@]}" -d '{"name":"__prueba__","description":"d","use_text":"u","price":"1"}' | python3 -c "import json,sys;d=json.load(sys.stdin);print(d[0]['id'] if isinstance(d,list) else '')")
verifica "leer pedidos"                       200     "$(code "$R/orders?limit=1" "${ADM[@]}")"
verifica "llamar create_order_transactional"  401/403/404 "$(code -X POST "$R/rpc/create_order_transactional" "${ADM[@]}" -d '{"p_order":{},"p_items":[]}')"
verifica "crear un producto"                  si      "$([ -n "$ID" ] && echo si || echo no)"
curl -s -o /dev/null -X DELETE "$R/products?id=eq.$ID" "${ADM[@]}"
# Se verifica el EFECTO (que ya no exista), no el código: con "Prefer: return=representation"
# PostgREST contesta 200 con el cuerpo en vez de 204.
QUEDA=$(curl -s "$R/products?id=eq.$ID&select=id" "${ADM[@]}" | python3 -c "import json,sys;print(len(json.load(sys.stdin)))")
verifica "borrar ese producto (ya no existe)" 0       "$QUEDA"
verifica "subir una imagen al bucket"         200     "$(code -X POST "$API_URL/storage/v1/object/media/_t/ok.png" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: image/png' --data-binary @"$PNG")"
verifica "subir un .exe (el bucket sólo acepta imágenes)" 400 "$(code -X POST "$API_URL/storage/v1/object/media/_t/x.exe" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/x-msdownload' --data-binary 'MZ')"

# limpieza
curl -s -o /dev/null -X DELETE "$R/inquiries?item_name=eq.__prueba_seguridad__" "${ADM[@]}"
curl -s -o /dev/null -X DELETE "$API_URL/storage/v1/object/media/_t/ok.png" -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN"
rm -f "$PNG"

echo; echo "Resultado: $ok bien, $mal mal"
[ "$mal" -eq 0 ]
