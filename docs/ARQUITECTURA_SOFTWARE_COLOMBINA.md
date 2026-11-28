# Documento de Arquitectura de Software

## Portal B2B de Gestión Comercial — Colombina del Perú S.A.C.

**Versión:** 0.1 — preliminar  
**Proyecto:** Análisis de Sistemas de Información  
**Alcance:** Subsistema 0, Administración de Distribuidores, y Subsistema 1, Gestión de Pedidos.  
**Estado:** Documento base para revisión del equipo y del docente.

> **Nota:** El documento 3er_SGPE-Documento de Arquitectura.pdf se utiliza como referencia metodológica. Sus decisiones concretas —Java, Oracle 11g, NetBeans y el sistema de ebanistería— no se trasladan literalmente a Colombina. Se conservan los principios de arquitectura de tres capas, control de acceso, base de datos centralizada y vistas 4+1.

## 1. Propósito

Este documento describe la arquitectura propuesta para el Portal B2B de Gestión Comercial de Colombina del Perú S.A.C. El portal digitaliza la relación comercial con distribuidores regionales, permitiendo mantener distribuidores, consultar catálogos personalizados y gestionar pedidos.

La arquitectura orienta la organización del monorepo, la separación entre presentación, aplicación y persistencia, el modelo de datos, las reglas de negocio, la API REST, las pruebas y el despliegue.

## 2. Alcance

### 2.1 Subsistemas seleccionados

| Subsistema | Nombre | Casos de uso |
|---|---|---|
| 0 | Administración de Distribuidores | CUS01, CUS02, CUS03, CUS04 |
| 1 | Gestión de Pedidos | CUS05, CUS06, CUS07, CUS08, CUS09 |

### 2.2 Incluido

- Autenticación mediante Supabase Auth.
- Autorización por roles y scopes.
- CRUD de distribuidores.
- Acuerdos comerciales con historial.
- Catálogo personalizado.
- Registro de pedidos.
- Cálculo de subtotales, descuentos y totales.
- Pedidos al contado y a crédito.
- Evaluación crediticia simulada.
- Formalización y consulta de pedidos.
- Auditoría funcional básica.

### 2.3 Fuera del primer incremento

- Importación y gestión aduanera.
- Inventario físico completo.
- Integración real con SUNAT.
- Facturación electrónica.
- Distribución y despacho completo.
- Cobranza, pagos y notas de crédito.
- SMTP e integraciones externas.

El inventario y el crédito se representarán mediante datos simulados suficientes para demostrar el flujo académico.

## 3. Referencias

- docs/INFORME_01_GRUPO_6_COLOMBINA.pdf: contexto, organización y alcance.
- docs/INFORME_02_GRUPO_6_Colombina.pdf: modelo del negocio, actores y procesos.
- docs/INFORME_03_GRUPO_6_COLOMBINA.pdf: requisitos y casos de uso.
- docs/3er_SGPE-Documento de Arquitectura.pdf: referencia de arquitectura 4+1 y tres capas.
- docs/proyectofinal_actividades.md: artefactos del Proceso Unificado.

## 4. Decisiones arquitectónicas

### 4.1 Estilo general

Se utilizará una aplicación web con frontend y backend separados lógicamente dentro de un monorepo. El backend expondrá una API REST y será el componente encargado de aplicar las reglas de negocio.

La solución será un monolito modular, no un conjunto de microservicios. Esto reduce la complejidad de desarrollo y despliegue, y resulta suficiente para el alcance académico.

### 4.2 Capas

1. Presentación: Next.js/React, formularios, tablas, navegación y consumo de la API.
2. Aplicación: Express, controladores, servicios, autenticación, autorización y reglas de negocio.
3. Persistencia: Supabase Server SDK, consultas PostgreSQL, políticas RLS y repositorios.

El frontend no ejecutará directamente reglas críticas como aprobar crédito, dar de baja un distribuidor o cambiar estados de pedidos.

### 4.3 Tecnologías

| Área | Decisión |
|---|---|
| Frontend | Next.js, React y TypeScript |
| Estilos | Tailwind CSS |
| Backend | Express y TypeScript |
| API | REST sobre HTTP/HTTPS |
| Base de datos | PostgreSQL administrado por Supabase |
| Acceso a datos | Supabase Server SDK; sin ORM tradicional |
| Autenticación | Supabase Auth |
| Autorización | Roles y scopes propios, reforzados con RLS |
| Control de versiones | Git |
| Organización | Monorepo |
| Despliegue | Vercel como primera opción; Render como alternativa |

> Supabase SDK es un cliente de acceso a datos y no un ORM tradicional. Se acepta esta decisión porque evita añadir otra abstracción de persistencia.

## 5. Vista de casos de uso

La siguiente tabla reemplaza al diagrama de casos de uso en esta versión.

| ID    | Subsistema | Caso de uso                | Actor principal          | Resultado esperado                                                 | Requisito |
| ----- | ---------- | -------------------------- | ------------------------ | ------------------------------------------------------------------ | --------- |
| CUS01 | 0          | Registrar Distribuidor     | Ejecutivo de Ventas      | Se registra un distribuidor activo con sus datos y acuerdo inicial | RF01      |
| CUS02 | 0          | Consultar Distribuidor     | Ejecutivo de Ventas      | Se consultan distribuidores por filtros y detalle                  | RF02      |
| CUS03 | 0          | Modificar Distribuidor     | Ejecutivo de Ventas      | Se actualizan datos comerciales o acuerdos                         | RF03      |
| CUS04 | 0          | Eliminar Distribuidor      | Ejecutivo de Ventas      | El distribuidor pasa a inactivo y pierde acceso                    | RF04      |
| CUS05 | 1          | Registrar Pedido           | Distribuidor             | Se crea un pedido al contado o pendiente de crédito                | RF05      |
| CUS06 | 1          | Consultar Catálogo         | Distribuidor             | Se muestran productos, precios y descuentos aplicables             | RF06      |
| CUS07 | 1          | Evaluar Crédito            | Analista de Contabilidad | Un pedido a crédito queda aprobado o rechazado                     | RF07      |
| CUS08 | 1          | Registrar Pedido Aceptado  | Asistente de Ventas      | Un pedido aprobado queda formalizado                               | RF08      |
| CUS09 | 1          | Consultar Estado de Pedido | Distribuidor             | El distribuidor consulta sus pedidos y estados                     | RF09      |

### 5.1 Actores y responsabilidades

| Actor o rol              | Responsabilidades                                             |
| ------------------------ | ------------------------------------------------------------- |
| Administrador General    | Usuarios, roles, scopes, catálogos base, zonas y parámetros   |
| Ejecutivo de Ventas      | Registrar, consultar, modificar y dar de baja distribuidores  |
| Analista de Contabilidad | Evaluar, aprobar o rechazar crédito simulado                  |
| Asistente de Ventas      | Formalizar pedidos aprobados                                  |
| Distribuidor             | Consultar catálogo, registrar pedidos y consultar sus pedidos |

## 6. Reglas de negocio

### 6.1 Usuarios, roles y seguridad

1. Todo usuario se autentica mediante Supabase Auth.
2. Todo usuario autenticado debe tener un registro en profiles.
3. Un usuario solo puede ejecutar operaciones autorizadas por su rol y scopes.
4. Un distribuidor solo consulta sus acuerdos, catálogo, pedidos y datos.
5. Un usuario inactivo no puede ejecutar operaciones de negocio.
6. Las claves secretas de Supabase nunca se exponen al frontend.
7. La autorización se valida en Express y las tablas sensibles se protegen con RLS.

### 6.2 Distribuidores

1. El RUC es obligatorio y único.
2. Razón social, dirección, zona, contacto y teléfono son obligatorios.
3. Un distribuidor se crea como ACTIVE.
4. La baja es lógica: el registro se conserva y pasa a INACTIVE.
5. No se permite la baja con pedidos activos o deuda pendiente.
6. Al darse de baja, el distribuidor pierde su acceso operativo.
7. Un distribuidor inactivo no puede registrar nuevos pedidos.

### 6.3 Acuerdos comerciales

1. Un distribuidor puede tener varios acuerdos.
2. Un acuerdo tiene fecha de inicio y fecha de fin opcional.
3. Solo un acuerdo vigente se utiliza para nuevos pedidos.
4. Un acuerdo define descuentos, modalidad de pago, línea de crédito y catálogos.
5. Los cambios no afectan pedidos existentes.
6. El pedido conserva snapshots de precio y descuento.

### 6.4 Productos y catálogos

1. Un producto puede pertenecer a varios catálogos.
2. Un catálogo puede asociarse a varios acuerdos.
3. Solo se muestran productos activos y habilitados por el acuerdo vigente.
4. El precio y descuento se congelan al registrar el pedido.
5. Un producto inactivo no puede agregarse a nuevos pedidos.

### 6.5 Pedidos

1. El pedido pertenece a un distribuidor activo.
2. Debe contener al menos un detalle.
3. La cantidad debe ser mayor que cero.
4. El total se calcula en el backend.
5. Los pedidos al contado pasan a CONFIRMED si hay stock simulado.
6. Los pedidos a crédito pasan a PENDING_CREDIT si hay stock simulado.
7. Un pedido con stock insuficiente no queda confirmado.
8. Solo Contabilidad puede aprobar o rechazar crédito.
9. Solo Asistencia de Ventas puede formalizar un pedido aprobado.
10. El distribuidor solo consulta sus propios pedidos.

### 6.6 Estados de pedido

    PENDING_CREDIT ──┬── CONFIRMED ── PENDING_DISPATCH
                     └── REJECTED

    CONFIRMED ── PENDING_DISPATCH
    PENDING_DISPATCH ── IN_DISPATCH
    IN_DISPATCH ── DELIVERED

En este incremento se implementan principalmente PENDING_CREDIT, CONFIRMED, REJECTED y PENDING_DISPATCH.

## 7. Modelo de datos

### 7.1 Criterios

- Supabase Auth administra la identidad en auth.users.
- profiles relaciona identidad con datos de aplicación.
- Las claves primarias serán UUID.
- Las tablas principales tendrán created_at y updated_at.
- Se conservará historial mediante baja lógica, snapshots y auditoría.
- Las relaciones muchos-a-muchos tendrán tablas intermedias.
- Git conserva la historia del código; audit_logs conserva la historia de operaciones.

### 7.2 Tablas principales

#### profiles

Extiende auth.users con id UUID, full_name, email, status, created_at y updated_at.

#### roles

id, code, name y description. Códigos iniciales: ADMIN, SALES_EXECUTIVE, DISTRIBUTOR, ACCOUNTING_ANALYST y SALES_ASSISTANT.

#### profile_roles

Relaciona usuarios y roles: profile_id, role_id, assigned_by y assigned_at.

#### zones

Catálogo de zonas: norte, norte chico, sur, centro, selva u otras que confirme el equipo.

#### distributors

| Campo | Descripción |
|---|---|
| id | UUID |
| profile_id | Usuario distribuidor asociado |
| ruc | RUC único |
| business_name | Razón social |
| address | Dirección |
| contact_name | Contacto o jefe de compras |
| phone | Teléfono |
| zone_id | Zona |
| status | ACTIVE o INACTIVE |
| created_at, updated_at | Auditoría temporal |

#### commercial_agreements

| Campo | Descripción |
|---|---|
| id | UUID |
| distributor_id | Distribuidor |
| payment_method | CASH o CREDIT |
| discount_percentage | Descuento |
| credit_limit | Línea de crédito |
| valid_from, valid_until | Vigencia |
| status | DRAFT, ACTIVE, EXPIRED o CANCELLED |
| created_by | Usuario creador |

#### catalogs

Catálogos comerciales: id, name, description y status.

#### products

| Campo | Descripción |
|---|---|
| id | UUID |
| sku | SKU único |
| name | Nombre |
| description | Descripción |
| category | Categoría |
| base_price | Precio base |
| stock_simulated | Stock académico |
| status | ACTIVE o INACTIVE |

#### catalog_products

Relación muchos-a-muchos entre catálogos y productos. Puede contener catalog_price si cada catálogo tiene precios propios.

#### agreement_catalogs

Relación entre acuerdos comerciales y catálogos.

#### orders

| Campo | Descripción |
|---|---|
| id | UUID |
| order_number | Número visible único |
| distributor_id | Distribuidor |
| commercial_agreement_id | Acuerdo aplicado |
| payment_method | Contado o crédito |
| status | Estado del pedido |
| requested_delivery_date | Fecha solicitada |
| subtotal | Antes de descuentos |
| discount_total | Descuentos |
| total | Total calculado |
| rejection_reason | Motivo de rechazo |
| created_at, updated_at | Auditoría temporal |

#### order_items

id, order_id, product_id, sku_snapshot, product_name_snapshot, quantity, unit_price, discount_percentage, subtotal y total.

#### credit_evaluations

id, order_id, current_debt, available_credit, decision, reason, evaluated_by y evaluated_at.

#### audit_logs

Registra creación, modificación, baja, aprobación y rechazo mediante actor_id, action, entity_type, entity_id, before_data, after_data y created_at.

#### scopes, menus, role_menus y menu_scopes

El catálogo `scopes` define los permisos y su ámbito (interno, distribuidor o sistema). `role_scopes` referencia este catálogo. `menus` registra las rutas implementadas, títulos, iconos, orden y disponibilidad; `role_menus` asigna menús a roles y `menu_scopes` expresa sus permisos compatibles. La matriz se administra desde el portal y sus modificaciones se auditan. Los roles y rutas iniciales se mantienen predefinidos.

### 7.3 Relaciones principales — PRELIMINAR

<pre class="mermaid">
erDiagram
    AUTH_USERS ||--|| PROFILES : extiende
    PROFILES ||--o{ PROFILE_ROLES : tiene
    ROLES ||--o{ PROFILE_ROLES : asigna
    PROFILES ||--o| DISTRIBUTORS : representa
    ZONES ||--o{ DISTRIBUTORS : contiene
    DISTRIBUTORS ||--o{ COMMERCIAL_AGREEMENTS : posee
    COMMERCIAL_AGREEMENTS }o--o{ CATALOGS : utiliza
    CATALOGS }o--o{ PRODUCTS : contiene
    DISTRIBUTORS ||--o{ ORDERS : realiza
    COMMERCIAL_AGREEMENTS ||--o{ ORDERS : aplica
    ORDERS ||--|{ ORDER_ITEMS : contiene
    PRODUCTS ||--o{ ORDER_ITEMS : incluye
    ORDERS ||--o| CREDIT_EVALUATIONS : recibe
    PROFILES ||--o{ AUDIT_LOGS : ejecuta
</pre>

Revisar si un acuerdo puede asociarse a múltiples catálogos y si los precios dependen del catálogo.

## 8. Vista lógica

### 8.1 Frontend

    app/
    ├── login/
    ├── dashboard/
    ├── distribuidores/
    ├── catalogo/
    ├── pedidos/
    └── admin/

    components/
    ├── ui/
    ├── forms/
    ├── tables/
    └── layout/

    lib/
    ├── api-client.ts
    ├── auth.ts
    └── validation.ts

    types/
    └── domain.ts

El frontend se encarga de presentación y validaciones de usabilidad. Las validaciones críticas se repiten en el backend.

### 8.2 Backend

    src/
    ├── app.ts
    ├── server.ts
    ├── config/
    ├── middleware/
    │   ├── auth.middleware.ts
    │   ├── authorization.middleware.ts
    │   └── error.middleware.ts
    ├── modules/
    │   ├── auth/
    │   ├── distributors/
    │   ├── agreements/
    │   ├── catalog/
    │   ├── orders/
    │   └── credit/
    ├── shared/
    └── infrastructure/
        └── supabase/

Cada módulo puede contener routes, controller, service, repository, schemas y types.

### 8.3 Endpoints preliminares

| Método | Endpoint | Caso |
|---|---|---|
| POST | /api/v1/distributors | CUS01 |
| GET | /api/v1/distributors | CUS02 |
| GET | /api/v1/distributors/:id | CUS02 |
| PATCH | /api/v1/distributors/:id | CUS03 |
| POST | /api/v1/distributors/:id/deactivate | CUS04 |
| GET | /api/v1/catalog | CUS06 |
| POST | /api/v1/orders | CUS05 |
| GET | /api/v1/orders | CUS09 |
| GET | /api/v1/orders/:id | CUS09 |
| GET | /api/v1/credit/pending | CUS07 |
| POST | /api/v1/orders/:id/approve-credit | CUS07 |
| POST | /api/v1/orders/:id/reject-credit | CUS07 |
| POST | /api/v1/orders/:id/formalize | CUS08 |

**PRELIMINAR:** congelar nombres y estados antes de desarrollar frontend y backend en paralelo.

## 9. Autenticación y autorización

1. El usuario inicia sesión mediante Supabase Auth.
2. Supabase devuelve un JWT.
3. El frontend envía Authorization: Bearer token.
4. Express verifica el token usando el cliente server-side.
5. El backend obtiene perfil, roles y scopes.
6. El middleware permite o rechaza el endpoint.
7. Las consultas aplican el filtro por usuario o distribuidor.

El cliente con privilegios de servidor solo existe en el backend. Las tablas sensibles se protegen también mediante RLS.

| Rol | Scopes sugeridos |
|---|---|
| ADMIN | users:*, roles:*, catalog:*, distributors:*, orders:* |
| SALES_EXECUTIVE | distributors:read, distributors:create, distributors:update, distributors:deactivate |
| DISTRIBUTOR | catalog:read, orders:create, orders:read-own |
| ACCOUNTING_ANALYST | orders:read, credit:read, credit:approve, credit:reject |
| SALES_ASSISTANT | orders:read, orders:formalize |

### 9.1 Navegación y sesiones web — plan 1 implementado

La navegación se obtiene mediante `GET /api/v1/navigation`, cruzando rol, asignación de menú, estado y scope efectivo. Los roles internos acumulan accesos; DISTRIBUTOR mantiene su ámbito exclusivo. Los niveles son informativos y no conceden permisos por comparación numérica. La configuración ADMIN es fija y se conservan los menús Inicio y Roles y accesos.

Next.js valida sesión y menú antes de renderizar cada página. El navegador usa un gateway del mismo origen, con tokens en cookies HTTP-only y protección de mutaciones por Origin; las credenciales secretas de Supabase permanecen en Express. Los menús controlan entrada a las páginas; los scopes controlan operaciones en Express y en las funciones SQL. Cada cambio de matriz queda auditado.

## 10. Vista de procesos

### 10.1 Registrar distribuidor

1. Ejecutivo solicita el formulario.
2. Frontend valida campos obligatorios.
3. API valida JWT y scope.
4. Servicio verifica RUC único.
5. Servicio crea distribuidor y acuerdo inicial.
6. Se registra auditoría.
7. API devuelve resultado.

### 10.2 Registrar pedido al contado

1. Distribuidor consulta catálogo vigente.
2. Selecciona productos y cantidades.
3. Backend verifica que esté activo.
4. Backend identifica acuerdo aplicable.
5. Verifica productos y stock simulado.
6. Calcula totales.
7. Guarda pedido como CONFIRMED.
8. Registra auditoría.

### 10.3 Pedido a crédito

1. Distribuidor crea pedido con modalidad crédito.
2. Backend calcula total y verifica stock.
3. Guarda como PENDING_CREDIT.
4. Contabilidad consulta pendientes.
5. Analista revisa deuda y crédito simulado.
6. Registra aprobación o rechazo.
7. Pedido pasa a CONFIRMED o REJECTED.

### 10.4 Errores y atomicidad

- El total se calcula exclusivamente en el backend.
- Pedido y detalles deben guardarse de forma atómica.
- El stock simulado no puede quedar negativo.
- Las respuestas de error seguirán una estructura común.

## 11. Vista de implementación

    colombina/
    ├── apps/
    │   ├── web/
    │   └── api/
    ├── packages/
    │   ├── shared-types/
    │   ├── validation/
    │   └── config/
    ├── supabase/
    │   ├── migrations/
    │   ├── seed.sql
    │   └── config.toml
    ├── docs/
    ├── package.json
    └── README.md

**PRELIMINAR:** el repositorio actual contiene colombina-app/ y colombina-api/ en la raíz. Puede conservarse esa estructura durante la primera iteración y migrarse luego a apps/web y apps/api.

## 12. Vista de despliegue

### 12.1 Desarrollo local

    Navegador
       │
       ├── localhost:3000 → Next.js
       │                         │
       │                         └── REST
       │
       └── localhost:4000 → Express + TypeScript
                                  │
                                  └── HTTPS → Supabase
                                      ├── Auth
                                      └── PostgreSQL

### 12.2 Demostración por internet

La primera opción será Vercel para Next.js y, si la prueba resulta compatible, también para Express. La alternativa será Render para el Web Service del backend. El endpoint /health debe validarse antes de escoger definitivamente el proveedor.

**PRELIMINAR:** el backend no debe depender de almacenamiento local persistente, porque Vercel y los servicios gratuitos pueden ser serverless o reiniciarse.

### 12.3 Variables de entorno

Frontend:

    NEXT_PUBLIC_API_URL=
    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

Backend:

    PORT=4000
    SUPABASE_URL=
    SUPABASE_SECRET_KEY=
    FRONTEND_URL=
    NODE_ENV=development

Las claves secretas solo deben existir en backend o en variables protegidas del proveedor.

## 13. Requisitos no funcionales y verificación

| ID | Requisito | Verificación |
|---|---|---|
| RNF01 | Consultas en máximo 3 segundos | Medición de endpoints principales |
| RNF02 | 50 usuarios simultáneos | Prueba básica de carga o justificación |
| RNF03 | Usuario y contraseña | Login y credenciales inválidas |
| RNF04 | Acceso según rol | Pruebas por endpoint |
| RNF05 | Distribuidor solo ve sus datos | Pruebas con dos distribuidores |
| RNF06 | Interfaz sencilla | Pruebas de aceptación |
| RNF07 | Chrome, Firefox y Edge | Validación manual |
| RNF08 | Disponibilidad laboral | Documentar limitaciones del proveedor |
| RNF09 | Integración SUNAT | Declarada futura para este incremento |

## 14. Pruebas

### Unitarias

- Validación de RUC.
- Cálculo de descuentos y totales.
- Transiciones de estados.
- Reglas de baja.
- Reglas de crédito.

### Integración

- API con Supabase.
- Validación de JWT.
- Aplicación de scopes.
- Creación de pedidos y detalles.
- Aislamiento de pedidos por distribuidor.

### Aceptación

- Registrar, consultar, modificar y dar de baja distribuidor.
- Consultar catálogo.
- Registrar pedido contado.
- Registrar pedido crédito.
- Aprobar y rechazar crédito.
- Formalizar pedido.
- Consultar estados.

## 15. Trazabilidad

| Requisito | Caso de uso | Módulo backend | Pantalla |
|---|---|---|---|
| RF01 | CUS01 | distributors | Registro |
| RF02 | CUS02 | distributors | Listado y detalle |
| RF03 | CUS03 | distributors | Edición |
| RF04 | CUS04 | distributors | Baja lógica |
| RF05 | CUS05 | orders | Nuevo pedido |
| RF06 | CUS06 | catalog | Catálogo |
| RF07 | CUS07 | credit | Evaluación |
| RF08 | CUS08 | orders | Pedidos aprobados |
| RF09 | CUS09 | orders | Mis pedidos |

## 16. Riesgos y decisiones pendientes

| Riesgo o pendiente | Tratamiento |
|---|---|
| Documento de referencia de otro dominio | Reutilizar principios, no entidades ni tecnologías |
| Supabase SDK no es ORM | Documentar repositorios propios sobre el SDK |
| RLS y autorización pueden duplicar reglas | Definir matriz de acceso y probar ambos niveles |
| Express en Vercel tiene modelo serverless | Probar /health, CORS, variables y tiempos |
| Crédito e inventario son simulados | Marcarlo en modelo y presentación |
| RNF09 excede el alcance | Declararlo integración futura |
| Express generado aún está en JavaScript | Migrarlo antes de los módulos de negocio |

## 17. Iteraciones propuestas

1. Base técnica: monorepo, TypeScript, Supabase, cliente server-side, /health, migraciones y seed.
2. Autenticación: login, perfil, roles, scopes y middleware.
3. Subsistema 0: distribuidores, acuerdos, baja lógica y auditoría.
4. Catálogo y pedidos: productos, catálogos, carrito y totales.
5. Crédito y estados: evaluación, aprobación, rechazo, formalización y consulta.
6. Cierre: pruebas, despliegue, manual técnico y manual de usuario.

## 18. Confirmaciones posteriores

1. Si el repositorio se moverá inmediatamente a apps/web y apps/api.
2. Si cada distribuidor tendrá exactamente un perfil de usuario.
3. Si un acuerdo puede asociarse a múltiples catálogos.
4. Si los precios dependen del catálogo.
5. Si el Administrador crea usuarios o solo asigna roles.
6. Si el backend final se desplegará en Vercel o Render.
7. Si se implementará RLS desde la primera migración.

## Anexo. Fuentes técnicas

- Vercel, Express: https://vercel.com/docs/frameworks/backend/express
- Render, servicios gratuitos: https://render.com/docs/free
- Supabase, paquetes server-side: https://supabase.com/docs/guides/auth/choosing-a-server-package

