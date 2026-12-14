# Colombina · Portal comercial B2B

Frontend Next.js 16, React 19, TypeScript y Tailwind. Implementa el plan 1: los roles, scopes y menús se definen en PostgreSQL; la navegación se obtiene de Express. Incluye login, inicio por perfil, distribuidores y acuerdos, catálogo personalizado, creación y consulta de pedidos, crédito, formalización, usuarios, recursos comerciales, auditoría y matriz de accesos.

## Arranque local

1. Ejecuta **una sola vez** `../supabase/setup.sql` en un proyecto Supabase nuevo. Este archivo ya incluye las tablas de navegación y sus datos iniciales; sustituye la versión anterior que aún no habías ejecutado.
2. Crea el primer usuario en Supabase Authentication y asigna ADMIN mediante `../supabase/bootstrap-admin.sql`, sustituyendo el correo indicado.
3. En Supabase Authentication → URL Configuration, agrega `http://localhost:3000/nueva-contrasena` (y la URL de producción equivalente) a Redirect URLs. Configura el mismo valor en `PASSWORD_RECOVERY_REDIRECT_URL` del API.
3. Configura `../colombina-api/.env` siguiendo su `.env.example`. Arranca Express desde `colombina-api/` con `npm ci` y `npm run dev` (puerto 4000).
4. Copia `.env.example` a `.env.local` en este directorio. `API_URL=http://localhost:4000` es una variable de servidor; el navegador no recibe claves Supabase.
5. Desde `colombina-app/`, ejecuta `npm ci` y `npm run dev`. Abre `http://localhost:3000`.

El administrador puede crear las demás cuentas en **Usuarios**. Después, Ventas registra al distribuidor eligiendo una cuenta disponible y su acuerdo inicial. El usuario distribuidor ya podrá consultar su catálogo y registrar pedidos. No se crean usuarios ni contraseñas de demostración automáticamente.

Para producción: `npm run build` y `npm start`. El sitio necesita servidor Next.js; no es una exportación estática. Configura `API_URL` hacia Express si se despliega fuera de Vercel y HTTPS para las cookies Secure de producción. El proyecto usa Webpack y el comprobador TypeScript por API para compatibilidad con este entorno; las verificaciones de tipos permanecen habilitadas.

## Despliegue conjunto en Vercel

El `vercel.json` raíz define dos servicios: `colombina-app` es la única entrada pública y recibe `/(.*)`; `colombina-api` queda interno. El binding de `colombina-app` inyecta `COLOMBINA_API_URL` en sus funciones para que el gateway y las páginas de servidor llamen a Express. No definas esa variable manualmente en Vercel ni la expongas como `NEXT_PUBLIC_*`.

En las variables de entorno del proyecto configura solo las que consume Express: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `FRONTEND_URL` y `PASSWORD_RECOVERY_REDIRECT_URL`. Para producción, las dos últimas deben apuntar al dominio público del frontend; añade asimismo `<dominio>/nueva-contrasena` a los Redirect URLs de Supabase. Usa `vercel dev` (CLI 47.0.5 o posterior) para iniciar ambos servicios localmente.

## Accesos administrados en base de datos

| Tabla | Responsabilidad |
| --- | --- |
| `roles` | Cinco roles iniciales y su nivel organizacional |
| `profile_roles` | Roles de cada usuario |
| `scopes` | Catálogo de permisos, con ámbito interno, distribuidor o sistema |
| `role_scopes` | Operaciones permitidas por rol |
| `menus` | Rutas implementadas, títulos, iconos, orden, disponibilidad y relación padre opcional |
| `role_menus` | Menús habilitados por rol |
| `menu_scopes` | Permisos compatibles con cada menú |

La pantalla **Roles y accesos** permite elegir un rol, configurar scopes y menús, y editar la presentación de los menús. No crea código ni páginas nuevas: las rutas y requisitos de los 14 menús iniciales están predefinidos. La navegación actual es plana; `parent_id` queda preparado para agrupaciones futuras.

`GET /api/v1/navigation` devuelve solo menús activos, asignados a alguno de los roles del usuario y con al menos un scope compatible (o ninguno requerido, como Inicio). Los roles internos acumulan permisos y menús sin duplicados. Cada apertura de página valida sesión y navegación desde el servidor; una URL sin asignación muestra acceso no disponible.

La matriz es independiente de los controles de operaciones: retirar un menú revoca la entrada a su página; retirar un scope revoca su acción en Express y en las RPC. La base de datos valida dependencias: aprobar/rechazar crédito exige consultar crédito, consultar crédito/formalizar exige consultar pedidos, modificar distribuidores exige consultarlos y crear pedidos exige catálogo y pedidos propios. El rol distribuidor no recibe scopes internos; los roles internos no reciben scopes del distribuidor ni `*`. El administrador conserva su configuración y los menús Inicio/Accesos no se pueden deshabilitar globalmente. Todos los cambios quedan auditados.

## Sesiones y seguridad

El navegador se comunica con `/api/gateway/...` del propio Next.js. Este servidor reenvía las solicitudes a Express con el token guardado en cookie HTTP-only. Login y renovación guardan las credenciales en cookies y no devuelven tokens al JavaScript del navegador. Las cookies usan SameSite=Lax y Secure en producción; las mutaciones del gateway requieren el mismo Origin. El token se renueva al vencer usando la cookie de refresh. El cierre de sesión elimina las cookies incluso si Express no está disponible; revoca la sesión remota cuando el servicio responde correctamente.

El gateway no sustituye la autorización: Express verifica el JWT y los scopes vigentes; las funciones SQL validan al actor; RLS limita consultas directas a Supabase. No se almacenan tokens en localStorage ni se incluye la clave secreta en el frontend. La renovación concurrente se agrupa durante cinco segundos por instancia Next.js; para despliegues con varias réplicas debe validarse la rotación de sesiones con el proveedor real.

## Estructura

- `app/login`: formulario de acceso.
- `app/restablecer`: solicitud pública del correo de recuperación.
- `app/nueva-contrasena`: definición de contraseña desde el enlace recibido.
- `app/portal/[[...section]]`: páginas protegidas y comprobación de menús en servidor.
- `app/renovar`: recuperación de sesión expirada.
- `app/api/gateway/[...path]`: intercambio de cookies y comunicación con Express.
- `components/portal.tsx`: navegación y estructura responsive.
- `components/screens`: módulos de negocio y administración.
- `components/ui.tsx`: formularios, diálogos, tablas y estados comunes.
- `lib`: tipos, cliente HTTP y verificación de sesión.

Los datos mostrados proceden de la API. No hay resultados comerciales inventados ni modo de demostración en producción. El carrito permanece en memoria mientras se usa el módulo; no tiene recuperación persistente. Los selectores de configuración tienen un límite inicial de hasta 1000 registros según PostgREST; los listados principales están paginados.

## Verificación

```sh
npm run typecheck
npm run build
npm run test:smoke
```

`test:smoke` requiere primero el build e inicia servidores temporales: un backend simulado y Next en producción. Verifica login, cookies HTTP-only, rechazo de otro Origin, protección de páginas, navegación, refresh y logout. No usa claves ni contacta Supabase. Las pruebas SQL y de la API están en `../colombina-api/` (`npm test`).

Falta validar con el Supabase real y realizar una revisión visual interactiva en navegador. No se han realizado pruebas de carga ni de servicios remotos. El crédito, la deuda y el stock siguen siendo simulados conforme al alcance académico.
