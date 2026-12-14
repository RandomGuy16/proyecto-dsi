---
type: "query"
date: "2026-12-14T16:04:40.658576+00:00"
question: "Planifica implementacion de CUS10-CUS21 con pagos y validacion SUNAT simulados"
contributor: "graphify"
outcome: "useful"
source_nodes: ["orders.ts", "admin.ts", "app.ts", "core.ts", "server.ts", "Order", "Supabase Auth"]
---

# Q: Planifica implementacion de CUS10-CUS21 con pagos y validacion SUNAT simulados

## Answer

Expanded from graph vocabulary via: api backend catalog credit database distributor module orders route server supabase. Implement only a plan now. Phase 1: migrations for dispatches, delivery confirmations, invoices/tax documents, payments, credit notes, notifications and simulated validation/audit; add logistics and collections roles/scopes, RLS and transactional RPCs. Phase 2 implements CUS10-15 dispatch creation, simulated immediately accepted guide/invoice validation (no SUNAT network), delivery status and distributor tracking. Phase 3 implements CUS16-21 statements, receivables, exports, in-app simulated notices, analyst-triggered payments via an unlimited virtual gateway that auto-approves but still prevents overpayment, and credit notes via the simulator. Do not auto-settle invoices on creation so account statements and collections remain meaningful. Label simulated documents as non-legal/non-SUNAT. Use injected PaymentGateway and TaxValidationGateway interfaces, log simulator results and make operations idempotent/transactional. Add API modules, UI screens, menu scopes, OpenAPI, role/RLS and DB integration tests. No code changes yet.

## Outcome

- Signal: useful

## Source Nodes

- orders.ts
- admin.ts
- app.ts
- core.ts
- server.ts
- Order
- Supabase Auth