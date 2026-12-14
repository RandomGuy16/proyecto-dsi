# Colombina B2B API

API REST en Express 5 y TypeScript para los subsistemas **Administración de Distribuidores y Gestión de Pedidos (CUS01–CUS09)**. Usa Supabase Auth y PostgreSQL mediante Supabase SDK. Inventario y crédito son simulados. Importaciones, despacho físico, SUNAT, facturación y cobranza completa pertenecen a incrementos posteriores.

## Configuración

Requiere Node.js 22 o superior y un proyecto Supabase nuevo.

1. En Supabase **SQL Editor**, ejecuta [`../supabase/setup.sql`](../supabase/setup.sql). Incluye esquema, roles, funciones, permisos, RLS y catálogo de ejemplo. Ejecutarlo una sola vez. Como alternativa, aplica la migración y después `seed.sql`; no ejecutes ambas opciones sobre el mismo proyecto.
2. En **Authentication → Users**, crea el primer administrador. Reemplaza `REEMPLAZAR_CORREO_ADMIN` en [`../supabase/bootstrap-admin.sql`](../supabase/bootstrap-admin.sql) por ese correo y ejecuta el bloque.
3. Para cargar datos demostrativos, crea además una cuenta distinta para distribuidor, reemplaza ambos correos en [`../supabase/demo-data.sql`](../supabase/demo-data.sql) y ejecútalo. No crea contraseñas ni usuarios de Auth.
3. En **Authentication → Providers → Email**, desactiva el registro público si el portal se usará solo por invitación. Los nuevos usuarios del negocio los crea el administrador mediante la API; el SQL no inserta contraseñas en `auth.users`.
4. Copia `.env.example` a `.env` en `colombina-api/` y completa URL, clave publicable y clave secreta. Se aceptan las claves equivalentes legacy `anon` y `service_role`. La clave secreta se mantiene exclusivamente en el backend.
5. Desde `colombina-api/`:

```sh
npm ci
npm run dev
```

La API escucha en `http://localhost:4000`. Para producción: `npm run build` y `npm start`. Configura las mismas variables en el proveedor. `FRONTEND_URL` admite orígenes separados por coma. `/health` verifica el proceso; no comprueba conectividad con Supabase.

El script inicial está pensado para un proyecto nuevo. No elimina ni reconcilia tablas preexistentes. Las tablas de negocio pertenecen a `public`; la identidad permanece en `auth.users`.

## Roles y escala

| Rol | Nivel | Funciones |
| --- | ---: | --- |
| ADMIN | 100 | Administración completa, usuarios, roles, catálogo base, finanzas simuladas y auditoría |
| SALES_EXECUTIVE | 50 | Alta, consulta, modificación y baja de distribuidores y acuerdos |
| ACCOUNTING_ANALYST | 50 | Consulta de pedidos y evaluación de crédito |
| SALES_ASSISTANT | 30 | Consulta y formalización de pedidos |
| DISTRIBUTOR | 10 | Catálogo personalizado, nuevos pedidos y consulta de sus propios pedidos |

El nivel expresa la escala organizacional. Los permisos los determinan los **scopes**, no una comparación numérica: un ejecutivo no puede aprobar crédito por tener nivel 50. Se pueden combinar roles internos, acumulando sus scopes. El rol DISTRIBUTOR es exclusivo y se asocia a un único distribuidor. ADMIN puede operar todas las funciones internas; crear pedidos y consultar catálogo personalizado requiere una cuenta de distribuidor vinculada, pues estas operaciones actúan en nombre de ese cliente.

`GET /api/v1/auth/me` devuelve perfil, roles, scopes y nivel máximo. El administrador no puede quitarse sus propios permisos ni desactivarse. El acceso de un distribuidor se revoca mediante su baja, con las validaciones de negocio, y no mediante cambios directos de perfil.

## Navegación y matriz de accesos (plan 1)

El script inicial incluye `scopes`, `menus`, `role_menus` y `menu_scopes`. El frontend obtiene su navegación mediante `GET /api/v1/navigation`; este endpoint cruza el perfil activo, sus roles, la asignación de menús y los scopes efectivos. El nivel de rol sigue siendo informativo.

Administración de accesos:

- `GET /api/v1/admin/access-model`: roles, scopes, menús y asignaciones.
- `PUT /api/v1/admin/roles/:code/access`: reemplaza `{scopes: string[], menu_ids: UUID[]}` en una transacción auditada.
- `PATCH /api/v1/admin/menus/:id`: modifica título, icono, orden o disponibilidad.
- `GET /api/v1/distributors/options`: zonas, catálogos activos y cuentas distribuidoras disponibles para el formulario comercial.
- `GET /api/v1/admin/catalogs/:id/products`: productos y selección actual de un catálogo.

La matriz protege ADMIN y el menú Inicio; separa scopes internos y de distribuidor; valida permisos de consulta requeridos por las acciones. Deshabilitar un menú oculta su página; retirar el scope impide operar también por API. Los cambios se comprueban en cada solicitud. Las rutas existentes y requisitos de menú permanecen predefinidos. Consulta `../colombina-app/README.md` para usar la interfaz.

## Contrato y rutas

[`openapi.json`](openapi.json) se puede importar en Postman o Swagger Editor. También está disponible en `GET /openapi.json`. Todas las rutas `/api/v1/`, excepto login y refresh, requieren `Authorization: Bearer <access_token>`.

| Método | Ruta (prefijo `/api/v1`) | Acceso |
| --- | --- | --- |
| POST | `/auth/login`, `/auth/refresh`, `/auth/password-recovery`, `/auth/password-recovery/complete` | Público, limitado por IP |
| GET | `/auth/me` | Autenticado |
| POST | `/auth/logout` | Autenticado |
| GET | `/zones` | Autenticado |
| GET, POST | `/distributors` | Ventas o administrador |
| GET, PATCH | `/distributors/:id` | Ventas o administrador |
| GET | `/distributors/:id/agreements` | Ventas o administrador |
| POST | `/distributors/:id/deactivate` | Ventas o administrador |
| GET | `/catalog`, `/catalog/:id` | Distribuidor vinculado |
| GET, POST | `/orders` | Consulta según rol; creación por distribuidor vinculado |
| GET | `/orders/:id` | Propietario, Contabilidad, Asistencia o administrador |
| GET | `/credit/pending`, `/credit/:id` | Contabilidad o administrador |
| POST | `/orders/:id/approve-credit`, `/orders/:id/reject-credit` | Contabilidad o administrador |
| POST | `/orders/:id/formalize` | Asistencia o administrador |
| GET | `/admin/roles` | Administrador |
| GET, POST | `/admin/users` | Administrador |
| PATCH | `/admin/users/:id` | Administrador |
| GET, POST | `/admin/products`, `/admin/catalogs`, `/admin/zones` | Administrador |
| PATCH | `/admin/products/:id`, `/admin/catalogs/:id`, `/admin/zones/:id` | Administrador |
| PUT | `/admin/catalogs/:id/products` | Administrador |
| PATCH | `/admin/distributors/:id/finances` | Administrador |
| GET | `/admin/audit-logs` | Administrador |

Éxito: `{ "data": ... }`. Listados paginados: `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 42 } }`. Catálogo usa `data.products` y el mismo `meta`. Paginación `page >= 1`, `limit` de 1 a 100. Error: `{ "error": { "code": "...", "message": "...", "request_id": "..." } }`; validaciones incluyen `details`. También se devuelve `X-Request-Id`.

Filtros de distribuidores: `ruc` (prefijo), `business_name` (contiene), `zone_id`, `status`. Pedidos: `status`, `from`, `to`, `distributor_id` (solo personal autorizado; las cuentas distribuidoras siempre quedan filtradas por su identidad). Fechas de consulta se interpretan como días UTC. Catálogo: `search`, `category`. Auditoría: `entity_type`, `entity_id`.

Errores: 401 sesión inválida; 403 permiso o perfil inactivo; 404 recurso inexistente/inaccesible; 409 conflicto o regla de negocio; 422 datos inválidos; 413 cuerpo mayor a 128 KB; 429 límite de solicitudes. Los errores internos no exponen credenciales ni detalles SQL.

## Ejemplo de uso

Inicia sesión:

```sh
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"TU_CONTRASEÑA"}'
```

Usa `data.session.access_token` como Bearer. El login devuelve sesión Supabase (incluido `refresh_token`) y los permisos actuales. Refresh recibe `{"refresh_token":"..."}`. Logout revoca sesiones de actualización globalmente; un JWT ya emitido mantiene su validez hasta expirar. La baja/desactivación impide operar inmediatamente porque cada solicitud verifica el perfil actual.

`POST /auth/password-recovery` recibe `{ "email": "..." }` y siempre devuelve un mensaje genérico. Supabase envía el correo a `PASSWORD_RECOVERY_REDIRECT_URL` (por defecto, `/nueva-contrasena`). Esa página usa la sesión efímera del enlace solo para llamar a `POST /auth/password-recovery/complete` con la nueva contraseña; Express delega la actualización a Supabase Auth, sin usar privilegios de administrador.

Como administrador, crea una cuenta distribuidora. El resultado incluye `data.id`, que se utiliza como `profile_id`:

```json
{
  "email": "compras@example.com",
  "password": "UnaContraseñaTemporalSegura123!",
  "full_name": "Responsable de Compras",
  "roles": ["DISTRIBUTOR"]
}
```

`POST /admin/users` confirma el correo administrativamente. Comunica las credenciales por el mecanismo acordado para la demostración; no hay envío SMTP en este incremento. Usa el mismo endpoint con los otros códigos de rol para crear al ejecutivo, analista y asistente.

`POST /distributors`, como Ventas o administrador:

```json
{
  "profile_id": "UUID_DEVUELTO_AL_CREAR_USUARIO",
  "ruc": "20515108794",
  "business_name": "Distribuidor de demostración",
  "address": "Av. Principal 123, Lima",
  "contact_name": "Responsable de Compras",
  "phone": "999999999",
  "zone_id": "10000000-0000-4000-8000-000000000001",
  "agreement": {
    "payment_method": "CREDIT",
    "discount_percentage": 10,
    "credit_limit": 5000,
    "valid_from": "2026-01-01",
    "valid_until": null,
    "catalog_ids": ["20000000-0000-4000-8000-000000000001"]
  }
}
```

RUC: 11 dígitos, prefijo permitido y verificador matemático; no se consulta SUNAT. Debe ser único. El perfil debe existir y estar activo. `PATCH /distributors/:id` acepta cambios de datos comerciales y/o un objeto `agreement` completo. Un nuevo acuerdo expira el anterior y conserva su historial. No cambia el perfil ni el RUC.

Como distribuidor, `GET /catalog` muestra productos de sus catálogos vigentes. `POST /orders`:

```json
{
  "payment_method": "CREDIT",
  "requested_delivery_date": "2027-01-15",
  "items": [
    { "product_id": "30000000-0000-4000-8000-000000000001", "quantity": 2 }
  ]
}
```

La fecha debe ser actual o futura según America/Lima. El backend ignora cualquier precio propuesto por el cliente rechazando campos ajenos al contrato; obtiene precio y descuento vigentes y guarda snapshots. CASH se permite para todos los acuerdos; CREDIT requiere acuerdo CREDIT. Un pedido al contado queda `CONFIRMED`; uno a crédito queda `PENDING_CREDIT`.

Contabilidad consulta `/credit/pending` y `/credit/:orderId`. Aprueba con `POST /orders/:id/approve-credit` (sin cuerpo o `{}`) o rechaza con `POST /orders/:id/reject-credit`, cuerpo `{"reason":"Crédito insuficiente"}`. Asistencia formaliza un pedido confirmado con `POST /orders/:id/formalize`, cuerpo `{"confirmed_delivery_date":"2027-01-16"}`: pasa a `PENDING_DISPATCH`.

## Decisiones de negocio

- Un perfil por distribuidor y un acuerdo ACTIVE como máximo. Los acuerdos pueden vincular varios catálogos. Un producto usa precio base global; el descuento corresponde al acuerdo. No hay precios diferentes por catálogo en esta versión.
- Pedidos y detalles, importes, reserva de stock y auditoría se guardan en una misma transacción PostgreSQL. Se bloquean filas de distribuidor y productos en orden consistente para evitar sobreventa y decisiones crediticias simultáneas incompatibles.
- **Se reserva stock al registrar el pedido**, tanto CASH como CREDIT. Un rechazo de crédito lo devuelve una sola vez. Formalizar no lo descuenta nuevamente. Esta precisión adelanta la reserva respecto al flujo conceptual del Informe 03, para garantizar el stock de pedidos ya admitidos. Un pedido pendiente conserva su reserva hasta ser evaluado; no hay vencimiento automático ni cancelación en CUS01–CUS09.
- Crédito disponible = límite congelado del acuerdo del pedido − deuda simulada − pedidos CREDIT en CONFIRMED/PENDING_DISPATCH/IN_DISPATCH. La aprobación exige ausencia de deuda vencida y capacidad suficiente. No se contabiliza un pedido pendiente como deuda. Los cambios posteriores de acuerdo no modifican su límite congelado.
- `/admin/distributors/:id/finances` configura `current_debt` y `overdue_debt` simuladas (la vencida no puede superar la total). Representan obligaciones previas y **no deben incluir los pedidos abiertos ya comprometidos**, para evitar descontarlos dos veces.
- `stock_simulated` representa unidades disponibles después de reservas. Las modificaciones administrativas de este campo fijan la disponibilidad absoluta; no el stock físico total.
- La baja lógica requiere distribuidor activo sin deuda ni pedidos distintos de REJECTED/DELIVERED y desactiva su perfil. No hay reactivación ni eliminación física en este incremento.
- La auditoría conserva actor, acción, entidad, antes/después. Auth se administra mediante Supabase; las operaciones administrativas de perfiles se auditan sin contraseñas ni tokens.

## Seguridad y persistencia

Cada petición verifica el JWT mediante `auth.getUser()` y lee estado/roles/scopes desde PostgreSQL. Express filtra explícitamente los pedidos por propietario antes de consultarlos con la clave de servidor. Las funciones de negocio vuelven a comprobar el scope del actor. Estas RPC solo son ejecutables por `service_role`; un cliente autenticado no puede falsificar `p_actor` desde Supabase.

RLS habilitado en todas las tablas. `anon` no tiene acceso a datos. `authenticated` tiene solo SELECT con políticas; catálogos/productos se consultan por API para no revelar el portafolio no pactado. Las mutaciones directas desde navegador quedan bloqueadas. La clave de servidor omite RLS por diseño de Supabase y por eso permanece en Express.

Referencias: [Supabase Auth Admin](https://supabase.com/docs/reference/javascript/admin-api), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Express 5 y errores asíncronos](https://expressjs.com/en/5x/guide/error-handling/).

## Verificación y mantenimiento

```sh
npm run typecheck
npm run build
npm test
node scripts/build-sql.mjs
```

Las pruebas usan PostgreSQL embebido (PGlite), con un esquema mínimo que simula `auth.users`, `auth.uid()` y los roles de Supabase. Verifican migración/seed, RLS, transacciones, snapshots, crédito, stock, baja y permisos. Las pruebas HTTP usan un cliente Auth simulado y un puerto local temporal. No requieren claves ni modifican un proyecto remoto. La extensión `pgcrypto` se omite solo en el entorno de pruebas; `gen_random_uuid()` está disponible en el motor.

Antes del despliegue debe realizarse una prueba contra el proyecto Supabase real para verificar credenciales, Auth y PostgREST. No se han ejecutado pruebas de carga de 50 usuarios ni validado tiempos sobre infraestructura remota. Render puede ejecutar `npm start`; la adaptación serverless a Vercel queda pendiente de validación del proveedor, conforme al documento preliminar.
