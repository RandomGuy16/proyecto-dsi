# Complemento del Documento de Arquitectura del Software

## Portal B2B de Gestión Comercial — Colombina del Perú S.A.C.

**Documento base:** `Documento de Arquitectura - Grupo 2 - preliminar.pdf`, versión 4.0.
**Propósito:** completar únicamente las secciones y vistas que no están desarrolladas en el documento base.
**Criterio de evidencia:** **Implementado** describe comportamiento localizado en el código o la migración actual; **Propuesto** es diseño para un alcance todavía no implementado.

> Este complemento no reemplaza las secciones existentes del PDF. Los diagramas conceptuales llevan la marca `[esta es un ejemplo]`; deben validarse antes de incorporarlos como diseño aprobado. CUS10–CUS21 ya cuentan con una implementación académica en el repositorio; los pagos y documentos tributarios son simulados y no tienen validez financiera o tributaria.

## 5.3.3.C Agrupación de clases de diseño — Gestión de Distribución

El documento base declara este subsistema y sus casos de uso CUS10–CUS15, pero omite su agrupación de clases. La siguiente organización conserva la notación IU/G/E del documento base y representa responsabilidades conceptuales; la implementación actual usa pantallas React, routers Express y funciones PostgreSQL, no clases con esos nombres.

| Grupo | Responsabilidad propuesta | Elementos |
|---|---|---|
| Interfaz (IU) | Consultar pedidos listos para despacho, generar la orden, registrar datos del traslado y consultar el estado | `IU_PedidosPorDespachar`, `IU_OrdenDespacho`, `IU_GuiaRemision`, `IU_Factura`, `IU_ConformidadEntrega`, `IU_EstadoDespacho` |
| Control (G) | Coordinar la preparación del despacho, emisión de documentos, registro de entrega y consultas de seguimiento | `G_Despacho`, `G_Comprobantes`, `G_Entrega`, `G_SeguimientoDespacho` |
| Entidad (E) | Representar el pedido formalizado, el despacho, sus documentos y la confirmación de entrega | `E_Pedido`, `E_OrdenDespacho`, `E_GuiaRemision`, `E_Factura`, `E_Transportista`, `E_Entrega` |
| Integración | Mantener intercambiable la validación tributaria y la notificación | Validación local `SIM-SUNAT-*` y recordatorio dentro del portal; no hay llamadas a SUNAT, bancos, pasarelas ni correo |

### 5.3.6 Asignación de operaciones — Gestión de Distribución

| Elemento propuesto | Responsabilidades | Colaboraciones |
|---|---|---|
| `G_Despacho` | Recuperar pedidos formalizados, registrar transportista y programación, crear la orden y actualizar el estado | `E_Pedido`, `E_OrdenDespacho`, `E_Transportista` |
| `G_Comprobantes` | Preparar guía y factura usando los datos del pedido y despacho; registrar el resultado de la emisión | `issue_shipping_guide`, `issue_invoice`; validación local inmediata, sin conexión externa |
| `G_Entrega` | Registrar conformidad u observaciones, fecha efectiva y transición de estado | `E_OrdenDespacho`, `E_Entrega`, `E_Pedido` |
| `G_SeguimientoDespacho` | Consultar los despachos visibles para el usuario y presentar su estado | `E_Pedido`, `E_OrdenDespacho`, `E_Entrega` |

### 5.3.7 Asignación de operaciones — Gestión de Cobranza

El documento base ya enumera clases para este subsistema en 5.3.3.D, pero no desarrolla sus responsabilidades y colaboraciones. Actualmente las responsabilidades se cubren desde `colombina-api/src/modules/fulfillment.ts` y `supabase/migrations/202612140001_fulfillment_collections.sql`.

| Elemento propuesto | Responsabilidades | Colaboraciones |
|---|---|---|
| `G_EstadoCuenta` | Consolidar facturas, pagos, deuda y crédito disponible para un distribuidor | `E_Distribuidor`, `E_Factura`, `E_Pago`, `E_EstadoCuenta` |
| `G_CuentasPorCobrar` | Consultar y filtrar la cartera por fecha, zona, distribuidor y estado | `E_Distribuidor`, `E_Factura`, `E_EstadoCuenta` |
| `G_ReporteCobranza` | Calcular saldo total, vencido, pagos y notas de crédito | RPC `collection_report`; no se exporta a archivo |
| `G_NotificacionVencimiento` | Registrar un recordatorio interno y conservar su estado | RPC `create_collection_notification`; no envía correo |
| `G_Pago` | Validar y registrar pagos parciales o totales, actualizar saldo y exposición crediticia | RPC `register_virtual_payment`; aprobación automática con saldo virtual ilimitado, limitada al saldo facturado |
| `G_NotaCredito` | Validar y registrar una nota de crédito asociada a una factura | RPC `issue_credit_note`; código local ficticio, sin validez tributaria |

#### Diagrama de clases conceptual para los subsistemas 2 y 3

```mermaid
classDiagram
    %% [esta es un ejemplo] Clases conceptuales; validar con requisitos y diseño antes de aprobar.
    class G_Despacho
    class G_Comprobantes
    class G_Entrega
    class G_SeguimientoDespacho
    class G_EstadoCuenta
    class G_CuentasPorCobrar
    class G_ReporteCobranza
    class G_NotificacionVencimiento
    class G_Pago
    class G_NotaCredito

    class E_Pedido
    class E_OrdenDespacho
    class E_Transportista
    class E_GuiaRemision
    class E_Factura
    class E_Entrega
    class E_EstadoCuenta
    class E_Pago
    class E_NotaCredito
    class E_NotificacionVencimiento

    G_Despacho --> E_Pedido
    G_Despacho --> E_OrdenDespacho
    G_Despacho --> E_Transportista
    G_Comprobantes --> E_OrdenDespacho
    G_Comprobantes --> E_GuiaRemision
    G_Comprobantes --> E_Factura
    G_Entrega --> E_OrdenDespacho
    G_Entrega --> E_Entrega
    G_SeguimientoDespacho --> E_Pedido
    G_SeguimientoDespacho --> E_OrdenDespacho
    G_EstadoCuenta --> E_EstadoCuenta
    G_EstadoCuenta --> E_Factura
    G_EstadoCuenta --> E_Pago
    G_CuentasPorCobrar --> E_Factura
    G_ReporteCobranza --> E_Factura
    G_NotificacionVencimiento --> E_NotificacionVencimiento
    G_Pago --> E_Pago
    G_Pago --> E_Factura
    G_NotaCredito --> E_NotaCredito
    G_NotaCredito --> E_Factura
```

## 6. Vista de Procesos

### 6.1 Procesamiento de una solicitud de pedido

**Implementado:** el navegador usa el gateway del frontend; Express autentica y autoriza la solicitud, valida el cuerpo y delega las operaciones transaccionales a funciones RPC de Supabase. El alta de pedido invoca `create_order`; la evaluación de crédito invoca `evaluate_credit`; la formalización invoca `formalize_order`. El flujo de despacho, documentos simulados y entrega usa `create_dispatch`, `issue_shipping_guide`, `issue_invoice` y `confirm_delivery`.

```mermaid
sequenceDiagram
    %% [esta es un ejemplo] Secuencia basada en las rutas y RPC actuales.
    actor Distribuidor
    participant Web as colombina-app
    participant Gateway as Gateway Next.js
    participant API as colombina-api (Express)
    participant DB as Supabase/PostgreSQL

    Distribuidor->>Web: Completa y envía el pedido
    Web->>Gateway: POST /api/gateway/orders
    Gateway->>API: POST /api/v1/orders + token
    API->>API: Autenticar, autorizar y validar datos
    API->>DB: RPC create_order(actor, pedido)
    DB-->>API: Pedido creado con estado inicial
    API-->>Gateway: Respuesta normalizada
    Gateway-->>Web: Resultado del pedido
```

### 6.2 Estados del pedido

El flujo implementado cubre el pedido, evaluación de crédito, formalización, despacho y entrega. La facturación y cobranza se registran en tablas separadas; cada validación tributaria está marcada como simulada.

```mermaid
stateDiagram-v2
    %% [esta es un ejemplo] Vista resumida de las transiciones implementadas y cubiertas por pruebas.
    [*] --> CONFIRMED: contado con stock
    [*] --> PENDING_CREDIT: crédito con stock
    PENDING_CREDIT --> CONFIRMED: aprobar crédito
    PENDING_CREDIT --> REJECTED: rechazar crédito
    CONFIRMED --> PENDING_DISPATCH: formalizar pedido
    PENDING_DISPATCH --> IN_DISPATCH: crear despacho
    IN_DISPATCH --> DELIVERED: guía y factura simuladas, confirmar entrega
```

## 7. Vista de Implementación

### 7.1 Organización actual del monorepo

**Implementado:** `colombina-app` y `colombina-api` son proyectos separados dentro del repositorio. La API agrupa rutas por áreas de negocio, pero sus handlers acceden directamente a Supabase mediante `db.from(...)` y `rpc(...)`; no se encontró una capa Repository separada que abstraiga esas operaciones.

```mermaid
flowchart LR
    %% [esta es un ejemplo] Estructura observada en el repositorio; no implica que existan capas de repositorio.
    subgraph Frontend["colombina-app — Next.js"]
        Screens["Pantallas y componentes"]
        Client["lib/api.ts — api() y useApi()"]
        Session["lib/session.ts — sesión del portal"]
        Gateway["app/api/gateway/[...path]/route.ts"]
        Screens --> Client
        Client --> Gateway
    end

    subgraph Backend["colombina-api — Express"]
        Server["server.ts — composición e inicio"]
        App["app.ts — middleware y montaje de rutas"]
        Auth["auth.ts — autenticación"]
        Core["core.ts — autorización, errores y RPC"]
        Modules["modules: distributors, orders, fulfillment, admin, navigation"]
        Server --> App
        App --> Auth
        App --> Modules
        Modules --> Core
    end

    Gateway --> App
    Session --> App
    Modules --> Supabase["Supabase SDK / PostgreSQL"]
    Core --> Supabase
```

La carpeta `supabase/migrations/` define el esquema, las funciones SQL, las políticas RLS y las reglas de persistencia. El contrato HTTP publicado se mantiene en `colombina-api/openapi.json`.

### 7.2 Organización de los módulos del backend

| Módulo actual | Responsabilidad observada |
|---|---|
| `src/auth.ts` | Login, renovación, recuperación de contraseña, perfil y logout |
| `src/modules/distributors.ts` | Consulta, alta, edición, acuerdos y baja lógica de distribuidores |
| `src/modules/orders.ts` | Catálogo, pedidos, crédito y formalización |
| `src/modules/fulfillment.ts` | Despachos, guías, facturas, estados de cuenta, pagos, notas y notificaciones simuladas |
| `src/modules/admin.ts` | Usuarios, roles, productos, catálogos, zonas y auditoría |
| `src/modules/navigation.ts` | Navegación y modelo de accesos |
| `src/core.ts` | Autorización, validación compartida, RPC y formato de errores |

### 7.3 Implementación de distribución y cobranza

La migración `supabase/migrations/202612140001_fulfillment_collections.sql` agrega despachos, guías de remisión, facturas, pagos, notas de crédito y notificaciones, con RLS, auditoría y funciones RPC. No crea usuarios; agrega scopes y menús a los roles existentes. El asistente de ventas opera despacho, guía y entrega; el analista de contabilidad consulta despachos para emitir facturas y opera cobranza; los distribuidores consultan su seguimiento y estado de cuenta.

El simulador tributario produce códigos `SIM-SUNAT-*` y marca los registros `is_simulated=true`. El pago virtual siempre se aprueba si el importe es positivo y no excede el saldo pendiente; la clave de idempotencia impide registrar dos veces la misma operación. Los recordatorios solo se guardan en la aplicación. Ningún flujo invoca proveedores externos.

## 8. Vista de Despliegue

### 8.1 Topología declarada

`vercel.json` define dos servicios de Vercel: `colombina-app`, con framework Next.js, y `colombina-api`, con framework Express y entrada `src/server.ts`. El servicio frontend tiene un binding al servicio API mediante `COLOMBINA_API_URL`, y las solicitudes entrantes se reescriben hacia la aplicación Next.js. La API usa Supabase como servicio externo de autenticación y datos.

```mermaid
flowchart LR
    %% [esta es un ejemplo] Vista derivada de vercel.json; verificar el entorno activo al desplegar.
    Browser["Navegador"]
    VercelApp["Vercel service: colombina-app (Next.js)"]
    VercelApi["Vercel service: colombina-api (Express)"]
    SupabaseAuth["Supabase Auth"]
    Postgres["Supabase PostgreSQL"]

    Browser -->|"HTTPS"| VercelApp
    VercelApp -->|"COLOMBINA_API_URL / HTTPS"| VercelApi
    VercelApi --> SupabaseAuth
    VercelApi --> Postgres
```

Los valores de conexión y credenciales se configuran en el entorno de despliegue y no se documentan aquí. El código consulta Supabase desde el backend; no se debe trasladar una clave privilegiada al navegador.

## 9. Patrones de Diseño y Arquitectónicos

Los siguientes patrones se identifican en el código actual. La denominación distingue los patrones de diseño de objeto del catálogo GoF de patrones arquitectónicos y prácticas de composición.

| Patrón | Problema y solución observada | Consecuencias y evidencia |
|---|---|---|
| **Chain of Responsibility / pipeline de middleware** | Permite aplicar pasos transversales a las solicitudes. Express encadena identificador de solicitud, seguridad, CORS, límites de tasa, autenticación, routers y manejador de errores. | Reutiliza validaciones y controles antes de llegar al endpoint; el orden del middleware importa. `colombina-api/src/app.ts`, `src/auth.ts` y `src/core.ts`. |
| **Inyección de dependencias y Composition Root** | Evita que la configuración HTTP y los módulos creen por sí mismos sus dependencias. `server.ts` construye clientes Supabase y `createApp(...)` los recibe; las funciones de router reciben el cliente. | Facilita pruebas y configuración, aunque la composición sigue concentrada en `app.ts`/`server.ts`. `colombina-api/src/server.ts`, `src/app.ts` y `src/modules/*.ts`. |
| **API Gateway / BFF** | Ofrece al navegador un punto del mismo origen que reenvía solicitudes a Express y centraliza cookies de sesión, renovación de tokens y tratamiento de respuestas. | Aísla las credenciales del cliente y simplifica el contrato frontend; el gateway es una frontera crítica que debe probarse. `colombina-app/app/api/gateway/[...path]/route.ts`. |
| **Strategy / inyección del simulador** | Permite sustituir la validación tributaria y la aprobación virtual sin acoplar los casos de uso a un proveedor. `createApp(...)` recibe `FulfillmentSimulators` y usa por defecto `localFulfillmentSimulators`. | La estrategia predeterminada genera referencias ficticias y nunca llama servicios externos; la interfaz facilita pruebas y futuros adaptadores. `colombina-api/src/simulators.ts`, `src/app.ts` y `src/modules/fulfillment.ts`. |
| **Singleflight / coalescencia de solicitudes** | Evita renovar varias veces el mismo refresh token cuando llegan solicitudes simultáneas. Un `Map` conserva la promesa pendiente por token y las solicitudes comparten su resultado. | Reduce renovaciones concurrentes dentro del proceso; no coordina instancias distintas de Vercel. `route.ts`, función `renew`. |
| **Custom Hook de React** | Reutiliza carga de datos, estados de loading/error, recarga y cancelación entre pantallas. `useApi()` encapsula ese comportamiento y llama al cliente `api()`. | Reduce duplicación de estado y efectos en componentes; no sustituye la autorización del backend. `colombina-app/lib/api.ts`. |
| **Monolito modular / routers por dominio** | Mantiene una API desplegable como un servicio, organizada en routers para distribuidores, catálogo, pedidos/crédito, administración y navegación. | Simplifica el despliegue actual y mantiene límites funcionales; la persistencia todavía se invoca desde los handlers, sin repositorios separados. `colombina-api/src/app.ts` y `src/modules/`. |

`api()` en el frontend también actúa como un cliente HTTP común y una fachada ligera sobre `fetch`, pero no se clasifica aquí como una implementación estricta del patrón GoF Facade. No se encontró una implementación explícita de Strategy ni Repository en los módulos revisados.

## 10. Estado de Implementación y Límite del Alcance

Esta separación evita presentar funciones descritas en casos de uso como si ya estuvieran disponibles en producción.

| Capacidad | Estado según el repositorio actual | Evidencia |
|---|---|---|
| Administración de distribuidores | Implementado | `distributors.ts`, rutas y funciones `save_distributor`/`deactivate_distributor` |
| Catálogo y acuerdos | Implementado | `orders.ts`, `admin.ts` y tablas de catálogos/acuerdos |
| Pedidos y evaluación de crédito | Implementado | Rutas de `orders`/`credit`, funciones SQL `create_order`, `evaluate_credit` y `formalize_order` |
| Gestión de distribución | Propuesto / no encontrado en la API actual | No hay router de despacho ni tablas de orden de despacho, guía o entrega en la migración inspeccionada |
| Gestión de cobranza | Parcial como datos de demostración; operaciones de cobranza no encontradas | Existe `set_simulated_finances`; no se encontraron tablas de pagos, facturas o notas de crédito ni rutas de cobranza |
| Integración SUNAT y correo | Propuesta en el documento base; no localizada en los módulos actuales | No hay módulos de integración ni endpoints correspondientes en el contrato OpenAPI actual |

El `openapi.json` y `supabase/migrations/202611180001_initial.sql` respaldan el alcance implementado de distribuidores, catálogo, pedidos, crédito, administración, acceso y auditoría. Antes de declarar CUS10–CUS21 como implementados, se deben añadir y verificar sus módulos, persistencia, integraciones y pruebas.

## 11. Verificación para la siguiente revisión

Antes de fusionar este complemento con el documento base:

1. Contrastar cada CUS y cada transición de estado con las rutas, funciones SQL y pruebas actuales.
2. Confirmar con el equipo si los subsistemas 2 y 3 son alcance futuro o deben recibir diseño completo en esta entrega.
3. Validar los diagramas propuestos con el docente/equipo y exportar los Mermaid como SVG o PNG si se insertan en Google Docs.
4. Mantener el estado **Implementado** separado de **Propuesto** en texto, tablas y diagramas.

## Fuentes de implementación consultadas

- `vercel.json`
- `colombina-app/app/api/gateway/[...path]/route.ts`
- `colombina-app/lib/api.ts`
- `colombina-app/lib/session.ts`
- `colombina-api/src/server.ts`
- `colombina-api/src/app.ts`
- `colombina-api/src/auth.ts`
- `colombina-api/src/core.ts`
- `colombina-api/src/modules/`
- `colombina-api/openapi.json`
- `colombina-api/test/`
- `supabase/migrations/202611180001_initial.sql`
