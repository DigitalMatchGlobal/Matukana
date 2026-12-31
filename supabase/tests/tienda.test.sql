-- Pruebas de la migración de tienda. Corren dentro de una transacción que se DESHACE al
-- final: no dejan nada en la base. Cada bloque falla con un error si algo no se cumple.
--   bash supabase/verificar-tienda.sh
BEGIN;

-- helper para no repetir: "esto tiene que fallar con este error"
CREATE FUNCTION pg_temp.debe_fallar(sql text, codigo text, que text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = codigo THEN RAISE NOTICE '  ✓ %', que; RETURN; END IF;
    RAISE EXCEPTION '  ✗ % — falló con % (%), esperaba %', que, SQLSTATE, SQLERRM, codigo;
  END;
  RAISE EXCEPTION '  ✗ % — NO falló y tenía que fallar', que;
END $$;

-- ───────────────────────────────────────────────────────────────────────────
DO $$ BEGIN RAISE NOTICE '%', '== Productos: precio y slug se mantienen solos =='; END $$;
DO $$
DECLARE a record; b record; c record;
BEGIN
  INSERT INTO products (name, description, use_text, price) VALUES ('Té de Cardón ñandú', 'd', 'u', '$ 12.500') RETURNING * INTO a;
  IF a.price_ars <> 12500 THEN RAISE EXCEPTION '  ✗ price_ars debía ser 12500 y es %', a.price_ars; END IF;
  IF a.slug <> 'te-de-cardon-nandu' THEN RAISE EXCEPTION '  ✗ slug inesperado: %', a.slug; END IF;
  IF a.is_active IS NOT TRUE THEN RAISE EXCEPTION '  ✗ is_active debía arrancar en true'; END IF;
  RAISE NOTICE '  ✓ producto nuevo con sólo texto: price_ars=12500, slug="%", activo', a.slug;

  INSERT INTO products (name, description, use_text, price) VALUES ('Té de Cardón ñandú', 'd', 'u', '$1') RETURNING * INTO b;
  IF b.slug <> 'te-de-cardon-nandu-2' THEN RAISE EXCEPTION '  ✗ el slug repetido debía sufijarse: %', b.slug; END IF;
  RAISE NOTICE '  ✓ mismo nombre → slug único ("%")', b.slug;

  UPDATE products SET price = '$13.000' WHERE id = a.id RETURNING * INTO c;
  IF c.price_ars <> 13000 THEN RAISE EXCEPTION '  ✗ editar el TEXTO debía actualizar el número: %', c.price_ars; END IF;
  RAISE NOTICE '  ✓ el panel viejo edita el texto "$13.000" → price_ars=13000';

  UPDATE products SET price_ars = 14250 WHERE id = a.id RETURNING * INTO c;
  IF c.price <> '$14.250' THEN RAISE EXCEPTION '  ✗ editar el NÚMERO debía reescribir el texto: %', c.price; END IF;
  RAISE NOTICE '  ✓ el panel nuevo edita el número 14250 → texto "%"', c.price;

  INSERT INTO products (name, description, use_text, price_ars) VALUES ('Sólo con número', 'd', 'u', 8800) RETURNING * INTO b;
  IF b.price <> '$8.800' THEN RAISE EXCEPTION '  ✗ crear con sólo price_ars debía dejar el texto "$8.800": %', b.price; END IF;
  RAISE NOTICE '  ✓ el panel nuevo crea un producto con SÓLO el número (8800) y el texto queda "%"', b.price;

  UPDATE products SET description = 'otra' WHERE id = a.id RETURNING * INTO c;
  IF c.price_ars <> 14250 OR c.price <> '$14.250' THEN RAISE EXCEPTION '  ✗ un cambio ajeno al precio lo alteró'; END IF;
  RAISE NOTICE '  ✓ editar otro campo no toca el precio';
END $$;

SELECT pg_temp.debe_fallar($q$INSERT INTO products (name,description,use_text,price,price_ars) VALUES ('x','d','u','$1',-5)$q$, '23514', 'precio negativo rechazado');

-- ───────────────────────────────────────────────────────────────────────────
DO $$ BEGIN RAISE NOTICE '%', '== create_order_transactional: creación e idempotencia =='; END $$;
DO $$
DECLARE
  p1 uuid := (SELECT id FROM products WHERE slug = 'aceite-de-oregano');
  p2 uuid := (SELECT id FROM products WHERE slug = 'agua-florida');
  ped jsonb; items jsonb; r1 record; r2 record; r3 record; n int;
BEGIN
  ped := jsonb_build_object(
    'customer_name','Ana Pérez','customer_email','ana@example.com','customer_phone','3874000000',
    'delivery_method','shipping','shipping_address','Calle 1 234','shipping_city','Cafayate','shipping_province','Salta',
    'subtotal',49000,'shipping_cost',30000,'total',79000,
    'idempotency_key','clave-test-1','idempotency_payload_hash','hash-A');
  items := jsonb_build_array(
    jsonb_build_object('product_id',p1,'product_name','Aceite de Orégano','unit_price',20000,'quantity',2,'total_price',40000),
    jsonb_build_object('product_id',p2,'product_name','Agua Florida','unit_price',9000,'quantity',1,'total_price',9000));

  SELECT * INTO r1 FROM create_order_transactional(ped, items);
  IF r1.status <> 'created' OR r1.order_number !~ '^MTK-[0-9]{6}$' OR r1.total <> 79000 THEN
    RAISE EXCEPTION '  ✗ creación inesperada: %', r1; END IF;
  RAISE NOTICE '  ✓ creado: % (total $%)', r1.order_number, r1.total;

  SELECT count(*) INTO n FROM order_items WHERE order_id = r1.order_id;
  IF n <> 2 THEN RAISE EXCEPTION '  ✗ debían ser 2 ítems y hay %', n; END IF;
  RAISE NOTICE '  ✓ los 2 ítems quedaron guardados en la misma transacción';

  SELECT * INTO r2 FROM create_order_transactional(ped, items);
  IF r2.status <> 'idempotent_replay' OR r2.order_id <> r1.order_id OR r2.order_number <> r1.order_number THEN
    RAISE EXCEPTION '  ✗ el reintento debía devolver el MISMO pedido: %', r2; END IF;
  SELECT count(*) INTO n FROM orders WHERE idempotency_key = 'clave-test-1';
  IF n <> 1 THEN RAISE EXCEPTION '  ✗ el reintento creó otro pedido (hay %)', n; END IF;
  RAISE NOTICE '  ✓ reintento con la misma clave y contenido → mismo pedido, no se duplica';

  SELECT * INTO r3 FROM create_order_transactional(ped || '{"idempotency_payload_hash":"hash-B"}'::jsonb, items);
  IF r3.status <> 'payload_mismatch' THEN RAISE EXCEPTION '  ✗ otro contenido con la misma clave debía dar payload_mismatch: %', r3; END IF;
  RAISE NOTICE '  ✓ misma clave con OTRO contenido → payload_mismatch (no pisa nada)';
END $$;

SELECT pg_temp.debe_fallar($q$SELECT * FROM create_order_transactional('{"customer_name":"a","customer_email":"a@a","customer_phone":"1","delivery_method":"pickup","subtotal":0,"shipping_cost":0,"total":0}'::jsonb, '[]'::jsonb)$q$, '22023', 'pedido sin ítems rechazado');

-- ───────────────────────────────────────────────────────────────────────────
DO $$ BEGIN RAISE NOTICE '%', '== Integridad en la base (no depende del código de la app) =='; END $$;
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,shipping_cost,total) VALUES ('MTK-X1','a','a@a','1','pickup',100,0,999)$q$, '23514', 'total que no cierra (subtotal + envío) rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,shipping_cost,total) VALUES ('MTK-X2','a','a@a','1','shipping',100,0,100)$q$, '23514', 'envío sin domicilio rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,shipping_cost,total,order_status) VALUES ('MTK-X3','a','a@a','1','pickup',1,0,1,'inventado')$q$, '23514', 'estado inventado rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,shipping_cost,total) VALUES ('MTK-X4','a','a@a','1','paloma',1,0,1)$q$, '23514', 'método de entrega inventado rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO order_items (order_id,product_name,unit_price,quantity,total_price) SELECT id,'x',10,2,999 FROM orders LIMIT 1$q$, '23514', 'ítem con total que no cierra rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO order_items (order_id,product_name,unit_price,quantity,total_price) SELECT id,'x',10,0,0 FROM orders LIMIT 1$q$, '23514', 'cantidad cero rechazada');

-- ───────────────────────────────────────────────────────────────────────────
DO $$ BEGIN RAISE NOTICE '%', '== Transferencia: descuento y medio de pago =='; END $$;
DO $$
DECLARE r record; o record;
BEGIN
  SELECT * INTO r FROM create_order_transactional(
    '{"customer_name":"T","customer_email":"t@e.com","customer_phone":"3874000000","delivery_method":"pickup","subtotal":100,"discount":10,"shipping_cost":0,"total":90,"payment_method":"transferencia","idempotency_key":"k-transf","idempotency_payload_hash":"h"}'::jsonb,
    '[{"product_name":"x","unit_price":100,"quantity":1,"total_price":100}]'::jsonb);
  SELECT payment_method, discount, total INTO o FROM orders WHERE id = r.order_id;
  IF o.payment_method <> 'transferencia' OR o.discount <> 10 OR o.total <> 90 THEN RAISE EXCEPTION '  ✗ transferencia mal guardada: %', o; END IF;
  RAISE NOTICE '  ✓ el pedido guarda el medio y el descuento (100 - 10 = 90)';
END $$;
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,discount,total) VALUES ('MTK-T1','a','a@a','1','pickup',10,20,0)$q$, '23514', 'descuento mayor que el subtotal rechazado');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,total,payment_method) VALUES ('MTK-T2','a','a@a','1','pickup',1,1,'trueque')$q$, '23514', 'medio de pago inventado rechazado');

DO $$ BEGIN RAISE NOTICE '%', '== Permisos: visitante anónimo =='; END $$;
SET LOCAL ROLE anon;
SELECT pg_temp.debe_fallar($q$SELECT * FROM orders$q$, '42501', 'no puede LEER pedidos');
SELECT pg_temp.debe_fallar($q$SELECT * FROM order_items$q$, '42501', 'no puede leer ítems de pedidos');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,total) VALUES ('MTK-H','a','a@a','1','pickup',1,1)$q$, '42501', 'no puede CREAR un pedido directo');
SELECT pg_temp.debe_fallar($q$SELECT * FROM create_order_transactional('{}'::jsonb, '[]'::jsonb)$q$, '42501', 'no puede llamar la función de crear pedidos');
SELECT pg_temp.debe_fallar($q$SELECT public.slugify('x')$q$, '42501', 'no puede usar las funciones internas');
RESET ROLE;

DO $$ BEGIN RAISE NOTICE '%', '== Estados: el circuito de un pedido PAGADO =='; END $$;
DO $$
DECLARE r record; pid uuid;
BEGIN
  -- el pedido que el webhook dejó como pagado (se hace como superusuario, igual que el servidor)
  SELECT * INTO r FROM create_order_transactional(
    '{"customer_name":"Pagado","customer_email":"p@e.com","customer_phone":"3874000000","delivery_method":"shipping","shipping_address":"Calle 1","shipping_city":"Salta","shipping_province":"Salta","subtotal":100,"shipping_cost":0,"total":100,"idempotency_key":"k-pagado","idempotency_payload_hash":"h"}'::jsonb,
    '[{"product_name":"x","unit_price":100,"quantity":1,"total_price":100}]'::jsonb);
  UPDATE orders SET payment_status = 'completed', order_status = 'processing', paid_at = now() WHERE id = r.order_id;
  PERFORM set_config('test.pagado', r.order_id::text, true);
  RAISE NOTICE '  ✓ el servidor deja un pedido pagado y en preparación';

  -- y uno cuyo pago falló (así la prueba del candado tiene contra qué probarse: sin una fila
  -- que cumpla el WHERE, un UPDATE no falla y la prueba daría "verde" sin probar nada)
  SELECT * INTO r FROM create_order_transactional(
    '{"customer_name":"Fallido","customer_email":"f@e.com","customer_phone":"3874000000","delivery_method":"pickup","subtotal":50,"shipping_cost":0,"total":50,"idempotency_key":"k-fallido","idempotency_payload_hash":"h2"}'::jsonb,
    '[{"product_name":"x","unit_price":50,"quantity":1,"total_price":50}]'::jsonb);
  UPDATE orders SET payment_status = 'failed' WHERE id = r.order_id;
  RAISE NOTICE '  ✓ el servidor deja un pedido con el pago fallido (el pedido sigue pendiente)';
END $$;

DO $$ BEGIN RAISE NOTICE '%', '== Permisos: admin logueado (authenticated) =='; END $$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE n int; id0 uuid; f timestamptz; g timestamptz;
BEGIN
  SELECT count(*) INTO n FROM orders;
  IF n < 1 THEN RAISE EXCEPTION '  ✗ el admin debía ver pedidos'; END IF;
  RAISE NOTICE '  ✓ puede leer pedidos (% visibles)', n;

  SELECT id, updated_at INTO id0, f FROM orders LIMIT 1;
  PERFORM pg_sleep(0.05);
  UPDATE orders SET order_status = 'cancelled', carrier = 'Andreani', tracking_number = 'AND123', admin_notes = 'ok' WHERE id = id0;
  SELECT updated_at INTO g FROM orders WHERE id = id0;
  IF NOT (g > f) THEN RAISE EXCEPTION '  ✗ updated_at debía avanzar'; END IF;
  RAISE NOTICE '  ✓ puede cambiar estado, transportista, guía y notas (y updated_at avanza solo)';
END $$;

-- Las pruebas de productos de arriba corren como superusuario y NO detectan problemas de
-- permisos dentro de los triggers. Esta es la prueba con el rol real del panel de Agus.
DO $$
DECLARE pr record;
BEGIN
  INSERT INTO products (name, description, use_text, price) VALUES ('Producto del admin', 'd', 'u', '$ 8.800') RETURNING * INTO pr;
  IF pr.price_ars <> 8800 OR pr.slug <> 'producto-del-admin' THEN
    RAISE EXCEPTION '  ✗ el admin creó un producto pero los campos automáticos fallaron: % / %', pr.price_ars, pr.slug; END IF;
  RAISE NOTICE '  ✓ el admin CREA un producto desde el panel (price_ars=8800, slug="%")', pr.slug;

  UPDATE products SET price = '$9.900' WHERE id = pr.id RETURNING * INTO pr;
  IF pr.price_ars <> 9900 THEN RAISE EXCEPTION '  ✗ el admin editó el precio y price_ars no siguió: %', pr.price_ars; END IF;
  UPDATE products SET price_ars = 10500 WHERE id = pr.id RETURNING * INTO pr;
  IF pr.price <> '$10.500' THEN RAISE EXCEPTION '  ✗ el admin editó price_ars y el texto no siguió: %', pr.price; END IF;
  RAISE NOTICE '  ✓ el admin EDITA el precio (texto y número) y quedan sincronizados';

  DELETE FROM products WHERE id = pr.id;
  RAISE NOTICE '  ✓ el admin BORRA un producto';
END $$;
-- El candado de estados: lo que cambia Agus tiene que ser coherente con el pago.
DO $$
DECLARE pid uuid := current_setting('test.pagado')::uuid; e text;
BEGIN
  UPDATE orders SET order_status = 'shipped', carrier = 'Correo Argentino', tracking_number = 'CA999' WHERE id = pid;
  SELECT order_status INTO e FROM orders WHERE id = pid;
  IF e <> 'shipped' THEN RAISE EXCEPTION '  ✗ el admin debía poder marcar como enviado un pedido PAGADO'; END IF;
  UPDATE orders SET order_status = 'completed' WHERE id = pid;
  RAISE NOTICE '  ✓ sí puede avanzar un pedido PAGADO: enviado → entregado, con transportista y guía';
END $$;
SELECT pg_temp.debe_fallar($q$UPDATE orders SET order_status = 'shipped' WHERE payment_status = 'pending'$q$, '23514', 'NO puede marcar como ENVIADO un pedido sin pagar');
SELECT pg_temp.debe_fallar($q$UPDATE orders SET order_status = 'processing' WHERE payment_status = 'pending'$q$, '23514', 'NO puede poner "en preparación" un pedido sin pagar');
SELECT pg_temp.debe_fallar($q$UPDATE orders SET order_status = 'completed' WHERE payment_status = 'failed'$q$, '23514', 'NO puede dar por ENTREGADO un pedido con el pago fallido');
SELECT pg_temp.debe_fallar($q$UPDATE orders SET total = 1, subtotal = 1, shipping_cost = 0$q$, '42501', 'NO puede reescribir totales');
SELECT pg_temp.debe_fallar($q$UPDATE orders SET payment_status = 'completed'$q$, '42501', 'NO puede marcar un pago como acreditado a mano');
SELECT pg_temp.debe_fallar($q$UPDATE orders SET customer_email = 'x@x.com'$q$, '42501', 'NO puede cambiar los datos del cliente');
SELECT pg_temp.debe_fallar($q$DELETE FROM orders$q$, '42501', 'NO puede borrar pedidos');
SELECT pg_temp.debe_fallar($q$INSERT INTO orders (order_number,customer_name,customer_email,customer_phone,delivery_method,subtotal,total) VALUES ('MTK-A','a','a@a','1','pickup',1,1)$q$, '42501', 'NO puede crear pedidos desde el navegador');
SELECT pg_temp.debe_fallar($q$SELECT * FROM create_order_transactional('{}'::jsonb, '[]'::jsonb)$q$, '42501', 'NO puede llamar la función de crear pedidos');
RESET ROLE;

DO $$ BEGIN RAISE NOTICE '%', ''; END $$;
DO $$ BEGIN RAISE NOTICE '%', 'TODO OK — la transacción se deshace, no queda nada.'; END $$;
ROLLBACK;
