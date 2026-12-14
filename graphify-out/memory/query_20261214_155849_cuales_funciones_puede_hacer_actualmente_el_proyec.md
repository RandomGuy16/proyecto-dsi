---
type: "query"
date: "2026-12-14T15:58:49.859068+00:00"
question: "Cuales funciones puede hacer actualmente el proyecto y que subsistemas o casos de uso implementa"
contributor: "graphify"
outcome: "useful"
source_nodes: ["admin.tsx", "distributors.tsx", "orders.tsx", "catalog.tsx", "access.tsx", "auth.ts", "distributors.ts", "orders.ts", "admin.ts", "app.ts"]
---

# Q: Cuales funciones puede hacer actualmente el proyecto y que subsistemas o casos de uso implementa

## Answer

Expanded from graph vocabulary via: access admin api auth catalog credit dashboard distributors orders product profile role users. The current project implements primarily subsystem 0 (Administracion de Distribuidores) and subsystem 1 (Gestion de Pedidos): auth/session and password recovery; user/role/scope/access administration; distributor CRUD and commercial agreements; zone/product/catalog administration and distributor-specific catalog; orders with items, price snapshots, stock and totals; order listing/detail; credit approval/rejection/context; order formalization; dashboards and audit log. API routes/modules and Supabase migration/RPCs support these flows. The preliminary architecture labels CUS01-04 as subsystem 0, CUS05-09 as subsystem 1. Distribution CUS10-15 and collections CUS16-21 are not implemented in the inspected API/migration; no dispatch, invoice, payment, credit-note or collection-report modules/tables were found. Clarify that these are subsystems 0 and 1, not business processes CUN0 and CUN1; the document uses CUN01 for order sales, CUN02 for distribution and CUN03 for collections.

## Outcome

- Signal: useful

## Source Nodes

- admin.tsx
- distributors.tsx
- orders.tsx
- catalog.tsx
- access.tsx
- auth.ts
- distributors.ts
- orders.ts
- admin.ts
- app.ts