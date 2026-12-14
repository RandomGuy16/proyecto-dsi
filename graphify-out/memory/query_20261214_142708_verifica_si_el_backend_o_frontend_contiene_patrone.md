---
type: "query"
date: "2026-12-14T14:27:08.340122+00:00"
question: "Verifica si el backend o frontend contiene patrones de diseño, incluidos patrones distintos de las fuentes 091-131"
contributor: "graphify"
outcome: "useful"
source_nodes: ["app.ts", "auth.ts", "core.ts", "orders.ts", "route.ts", "api.ts", "useApi()"]
---

# Q: Verifica si el backend o frontend contiene patrones de diseño, incluidos patrones distintos de las fuentes 091-131

## Answer

Expansion from graph vocabulary: architecture app backend frontend api auth route module server. Inspected non-sensitive source files only. Confirmed Chain of Responsibility through Express middleware order and auth/error handlers (colombina-api/src/app.ts:22-97, auth.ts:44, core.ts:29); Dependency Injection and composition root via createApp(db, publicClient, ...) and router factories receiving SupabaseClient (app.ts:14-19, modules/orders.ts:45); modular routers by domain (app.ts:86-92); frontend API Gateway/BFF proxy forwarding requests while managing HttpOnly cookies and refresh (colombina-app/app/api/gateway/[...path]/route.ts); Singleflight request coalescing for refresh, sharing one Promise per token (route.ts:5-19); and React custom-hook pattern for reusable loading/error/reload/cancellation (colombina-app/lib/api.ts:26-46), plus a shared API client facade (lib/api.ts:4-24). No distinct Repository or Strategy abstraction found in the inspected paths; order payment is represented by CASH/CREDIT and handlers call database RPC directly. These are concrete design/architectural patterns, not just names from the course sources.

## Outcome

- Signal: useful

## Source Nodes

- app.ts
- auth.ts
- core.ts
- orders.ts
- route.ts
- api.ts
- useApi()