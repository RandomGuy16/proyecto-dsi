# Graph Report - .  (2026-11-28)

## Corpus Check
- Corpus is ~38,374 words - fits in a single context window. You may not need a graph.

## Summary
- 302 nodes · 643 edges · 24 communities (16 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- API y autenticación
- Configuración frontend
- TypeScript frontend
- Configuración API
- Pantallas de negocio
- Administración y datos
- Formularios operativos
- Dependencias servidor
- Portal y perfiles
- TypeScript API
- Gateway y sesión
- Pruebas web
- Arquitectura de negocio
- Stack y seguridad
- Login e identidad visual
- Generación SQL
- Layout raíz
- Pruebas base de datos
- Lint
- Next configuración
- PostCSS
- Activo visual
- Proceso unificado

## God Nodes (most connected - your core abstractions)
1. `api()` - 19 edges
2. `useApi()` - 19 edges
3. `databaseError()` - 16 edges
4. `success()` - 16 edges
5. `compilerOptions` - 16 edges
6. `createApp()` - 15 edges
7. `rpc()` - 13 edges
8. `authorize()` - 12 edges
9. `value()` - 12 edges
10. `idOf()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Supabase Auth` --shares_data_with--> `Next.js Auth Gateway`  [INFERRED]
  colombina-api/README.md → colombina-app/README.md
- `Colombina Software Architecture` --cites--> `Architecture Reference Document`  [EXTRACTED]
  docs/ARQUITECTURA_SOFTWARE_COLOMBINA.md → docs/3er_SGPE-Documento de  Arquitectura.pdf
- `Colombina Software Architecture` --cites--> `Colombina Organization Report`  [EXTRACTED]
  docs/ARQUITECTURA_SOFTWARE_COLOMBINA.md → docs/INFORME_01_GRUPO_6_COLOMBINA.pdf
- `Colombina Software Architecture` --cites--> `Colombina Business Model`  [EXTRACTED]
  docs/ARQUITECTURA_SOFTWARE_COLOMBINA.md → docs/INFORME_02_GRUPO_6_Colombina.pdf
- `Colombina Software Architecture` --cites--> `Colombina Requirements`  [EXTRACTED]
  docs/ARQUITECTURA_SOFTWARE_COLOMBINA.md → docs/INFORME_03_GRUPO_6_COLOMBINA.pdf

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **B2B Authentication Flow** — colombina_api_readme_supabase_auth, colombina_app_readme_gateway, colombina_app_readme_http_only_cookies [INFERRED 0.85]

## Communities (24 total, 8 thin omitted)

### Community 0 - "API y autenticación"
Cohesion: 0.12
Nodes (44): createApp(), authenticate(), authRoutes(), loadPrincipal(), config, ApiError, authorize(), can() (+36 more)

### Community 1 - "Configuración frontend"
Cohesion: 0.06
Nodes (34): dependencies, next, react, react-dom, devDependencies, eslint, eslint-config-next, tailwindcss (+26 more)

### Community 2 - "TypeScript frontend"
Cohesion: 0.07
Nodes (28): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+20 more)

### Community 3 - "Configuración API"
Cohesion: 0.07
Nodes (27): devDependencies, @electric-sql/pglite, prettier, tsx, @types/cors, @types/express, @types/node, typescript (+19 more)

### Community 4 - "Pantallas de negocio"
Cohesion: 0.22
Nodes (16): Renew(), CatalogData, titles, Badge(), Empty(), Field(), Form(), Heading() (+8 more)

### Community 5 - "Administración y datos"
Cohesion: 0.16
Nodes (14): AuditRow, labels, Resource, ResourceRow, AccessModel, Agreement, Catalog, Envelope (+6 more)

### Community 6 - "Formularios operativos"
Cohesion: 0.27
Nodes (14): Access(), RoleEditor(), ResourceForm(), UserForm(), CatalogScreen(), DistributorDetail(), DistributorForm(), Options (+6 more)

### Community 7 - "Dependencias servidor"
Cohesion: 0.13
Nodes (15): dependencies, cors, dotenv, express, express-rate-limit, helmet, @supabase/supabase-js, zod (+7 more)

### Community 8 - "Portal y perfiles"
Cohesion: 0.27
Nodes (12): Audit(), CatalogMembership(), Resources(), Users(), Dashboard(), Distributors(), Orders(), useApi() (+4 more)

### Community 9 - "TypeScript API"
Cohesion: 0.15
Nodes (12): compilerOptions, esModuleInterop, module, moduleResolution, noUncheckedIndexedAccess, outDir, rootDir, skipLibCheck (+4 more)

### Community 10 - "Gateway y sesión"
Cohesion: 0.27
Nodes (9): handler(), refreshing, renew(), runtime, Page(), Portal(), apiBase(), portalSession() (+1 more)

### Community 11 - "Pruebas web"
Cohesion: 0.29
Nodes (6): backend, child, menus, profile, reservation, root

### Community 12 - "Arquitectura de negocio"
Cohesion: 0.38
Nodes (7): Architecture Reference Document, Colombina Software Architecture, B2B Portal Scope, Three-layer Architecture, Colombina Organization Report, Colombina Business Model, Colombina Requirements

### Community 13 - "Stack y seguridad"
Cohesion: 0.33
Nodes (6): Access Matrix, Colombina B2B API, Supabase Auth, Colombina B2B Frontend, Next.js Auth Gateway, HTTP-only Session Cookies

### Community 14 - "Login e identidad visual"
Cohesion: 0.47
Nodes (3): Brand(), Icon(), paths

## Knowledge Gaps
- **125 isolated node(s):** `name`, `version`, `private`, `type`, `node` (+120 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Dependencias servidor` to `Configuración API`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **What connects `name`, `version`, `private` to the rest of the system?**
  _125 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `API y autenticación` be split into smaller, more focused modules?**
  _Cohesion score 0.11883116883116883 - nodes in this community are weakly interconnected._
- **Should `Configuración frontend` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `TypeScript frontend` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._
- **Should `Configuración API` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._
- **Should `Dependencias servidor` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._