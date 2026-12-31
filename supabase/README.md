# Base local de Matukana

Réplica **local y aislada** de la base de producción, para construir la tienda sin tocar
nada de producción. Corre en Docker con su propio `project_id` (`matukana-local`) y sus
propios puertos (**5742x**), así que convive con los stacks de otros proyectos de esta
máquina (`dmg-ops` usa 54321–54323, `mb-test` el 56822).

## Uso

```bash
npm run stack:up       # levanta la base local (la primera vez baja imágenes)
npm run dev:local      # sitio en http://localhost:3021 contra la base LOCAL
npm run stack:check    # 14 pruebas de seguridad; sale con error si algo falla
npm run stack:reset    # vuelve a aplicar migraciones + seed (BORRA la base local)
npm run stack:down     # la apaga
```

Panel del sitio local: `dev@matukana.local` / `dev-local-123456` (sólo existe en esta
base). Studio: <http://127.0.0.1:57423>.

`dev:local` lee las llaves del stack en el momento y las pasa como variables del proceso,
que le ganan a cualquier `.env.local`. **No hay archivo de llaves que pueda quedar
apuntando a producción.** Usa la carpeta de build `.next-local` para no pisar el `.next`
del server normal.

## ⚠ Reglas

1. **Esta carpeta NO está vinculada a producción y no debe estarlo.** Nada de `supabase link`,
   `db push` ni `config push`. Una migración nueva llega a producción **a mano, con el OK de
   Gonzalo**, pegándola en el SQL Editor.
2. **`npm run dev` (puerto 3020) sigue apuntando a la base REAL.** Ahí un cambio hecho en `/admin`
   modifica el catálogo publicado y una foto subida va al Storage de producción. Para probar
   escrituras, usar `dev:local`.
3. **Nunca resetear ni apagar un stack que no sea éste.** Hay otros corriendo en Docker.
4. El `seed.sql` es una foto del catálogo **público** (10 productos, 9 terapias, 6 experiencias,
   5 fotos) tomada el 2026-11-09. `inquiries` no se copia: es privada.

## Qué se verificó contra producción, y qué no

Comparadas las **39 columnas** con los metadatos REST de producción: tipos, `NOT NULL`,
defaults y claves primarias, idénticos. La política de seguridad se verifica con
`npm run stack:check`.

**No verificado** (se hizo sin acceso SQL a producción): índices adicionales, triggers y
CHECKs. Si existen, no están en la baseline. Para confirmarlo, correr en el SQL Editor de
producción `pg_indexes`, `pg_trigger` y `pg_constraint`.

## Un gotcha que ya apareció

En el stack local las tablas nuevas **no heredan los permisos por defecto** que sí tenía
producción. La primera baseline hacía `REVOKE` sobre permisos que nunca existieron y dejaba todo
dando 401, incluso la lectura pública. Ahora cada tabla **declara su estado final** de permisos
(`REVOKE ALL` + `GRANT` explícitos). `stack:check` existe, en parte, para que esto no vuelva a
pasar sin que se note.
