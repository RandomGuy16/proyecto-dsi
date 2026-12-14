import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { can, type Principal } from "../src/core.js";
import { validRuc } from "../src/modules/distributors.js";
import { orderSchema } from "../src/modules/orders.js";
import { localFulfillmentSimulators } from "../src/simulators.js";
import type { SupabaseClient } from "@supabase/supabase-js";
test("RUC: formato y dígito verificador", () => {
  assert.equal(validRuc("20515108794"), true);
  assert.equal(validRuc("20515108795"), false);
  assert.equal(validRuc("00000000000"), false);
  assert.equal(validRuc("123"), false);
});
test("niveles no conceden funciones de otra área", () => {
  const sales: Principal = {
    id: "x",
    roles: ["SALES_EXECUTIVE"],
    level: 50,
    scopes: ["distributors:read"],
  };
  assert.equal(can(sales, "credit:approve"), false);
  assert.equal(can({ ...sales, scopes: ["*"] }, "credit:approve"), true);
});
test("simuladores tributario y de pago son locales e inmediatos", () => {
  const guide = localFulfillmentSimulators.validateTaxDocument("GUIA");
  const invoice = localFulfillmentSimulators.validateTaxDocument("FACT");
  const payment = localFulfillmentSimulators.approveVirtualPayment({
    invoice_id: "40000000-0000-4000-8000-000000000001",
    amount: 999999,
  });
  assert.match(guide.validation_code, /^SIM-SUNAT-GUIA-/);
  assert.match(invoice.validation_code, /^SIM-SUNAT-FACT-/);
  assert.match(payment.payment_reference, /^SIM-PAGO-/);
});
test("pedidos rechazan campos monetarios del cliente, cantidades y duplicados", () => {
  const id = "30000000-0000-4000-8000-000000000001";
  const body = {
    payment_method: "CASH",
    requested_delivery_date: "2099-01-01",
    items: [{ product_id: id, quantity: 2 }],
  };
  assert.equal(orderSchema.safeParse(body).success, true);
  assert.equal(orderSchema.safeParse({ ...body, total: 1 }).success, false);
  assert.equal(
    orderSchema.safeParse({ ...body, items: [...body.items, ...body.items] })
      .success,
    false,
  );
  assert.equal(
    orderSchema.safeParse({
      ...body,
      items: [{ product_id: id, quantity: -1 }],
    }).success,
    false,
  );
});
test("HTTP: salud, autenticación, permisos, validación y errores uniformes", async () => {
  let userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  let scopes = ["orders:create"];
  let rpcCalls = 0;
  let lastRpc = "";
  let active = true;
  let recoveryRedirect = "";
  let updatedPassword = "";
  const ownDistributor = "10000000-0000-4000-8000-000000000001";
  const orders = [
    {
      id: "40000000-0000-4000-8000-000000000001",
      distributor_id: ownDistributor,
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      distributor_id: "10000000-0000-4000-8000-000000000002",
    },
  ];
  const db = {
    auth: {
      getUser: async (token: string) =>
        token === "valid" || token === "recovery-token"
          ? { data: { user: { id: userId } }, error: null }
          : { data: { user: null }, error: { message: "bad" } },
      resetPasswordForEmail: async (
        _email: string,
        options: { redirectTo: string },
      ) => {
        recoveryRedirect = options.redirectTo;
        return { data: {}, error: null };
      },
      setSession: async ({
        access_token,
        refresh_token,
      }: {
        access_token: string;
        refresh_token: string;
      }) => ({
        data: { session: access_token === "recovery-token" && refresh_token === "recovery-refresh" ? {} : null },
        error: null,
      }),
      updateUser: async (body: { password: string }) => {
        updatedPassword = body.password;
        return { data: {}, error: null };
      },
    },
    from(table: string) {
      const filters: [string, unknown][] = [];
      const matching = () =>
        orders.filter((order) =>
          filters.every(
            ([key, value]) => order[key as keyof typeof order] === value,
          ),
        );
      return {
        select() {
          return this;
        },
        eq(key: string, value: unknown) {
          filters.push([key, value]);
          return this;
        },
        order() {
          return this;
        },
        range() {
          return this;
        },
        maybeSingle: async () => ({
          data:
            table === "profiles"
              ? { id: userId, status: active ? "ACTIVE" : "INACTIVE" }
              : table === "distributors"
                ? { id: ownDistributor }
                : (matching()[0] ?? null),
          error: null,
        }),
        then(resolve: Function) {
          const data =
            table === "profile_roles"
              ? [
                  {
                    role_code: "DISTRIBUTOR",
                    roles: {
                      level: 10,
                      role_scopes: scopes.map((scope) => ({ scope })),
                    },
                  },
                ]
              : matching();
          resolve({ data, error: null, count: data.length });
        },
      };
    },
    rpc: async (name: string) => {
      rpcCalls++;
      lastRpc = name;
      return { data: { id: "order", status: "CONFIRMED" }, error: null };
    },
  } as unknown as SupabaseClient;
  const app = createApp(db, () => db, ["http://localhost:3000"]);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const request = (path: string, init?: RequestInit) =>
    fetch(base + path, init);
  try {
    let res = await request("/health");
    assert.equal(res.status, 200);
    assert.ok(res.headers.get("x-request-id"));
    res = await request("/api/v1/orders");
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, "UNAUTHORIZED");
    res = await request("/api/v1/auth/password-recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com" }),
    });
    assert.equal(res.status, 200);
    assert.equal(recoveryRedirect, "http://localhost:3000/nueva-contrasena");
    res = await request("/api/v1/auth/password-recovery/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: "recovery-token",
        refresh_token: "recovery-refresh",
        password: "NuevaClaveSegura123!",
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(updatedPassword, "NuevaClaveSegura123!");
    res = await request("/api/v1/orders", {
      headers: { Authorization: "Bearer invalid" },
    });
    assert.equal(res.status, 401);
    res = await request("/api/v1/admin/users", {
      headers: { Authorization: "Bearer valid" },
    });
    assert.equal(res.status, 403);
    res = await request("/api/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ total: 1 }),
    });
    assert.equal(res.status, 422);
    assert.equal(rpcCalls, 0);
    res = await request("/api/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        payment_method: "CASH",
        requested_delivery_date: "2099-01-01",
        items: [
          { product_id: "30000000-0000-4000-8000-000000000001", quantity: 1 },
        ],
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(rpcCalls, 1);
    scopes = ["dispatch:create"];
    res = await request("/api/v1/dispatch", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        order_id: "bad",
        carrier_name: "Transportista",
        scheduled_date: "2099-01-03",
      }),
    });
    assert.equal(res.status, 422);
    assert.equal(rpcCalls, 1);
    res = await request("/api/v1/dispatch", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        order_id: "40000000-0000-4000-8000-000000000001",
        carrier_name: "Transportista",
        scheduled_date: "2099-01-03",
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(lastRpc, "create_dispatch");
    scopes = ["account:read-own"];
    res = await request("/api/v1/billing/invoices", {
      headers: { Authorization: "Bearer valid" },
    });
    assert.equal(res.status, 200);
    assert.equal(lastRpc, "list_invoices");
    scopes = ["payments:register"];
    res = await request(
      "/api/v1/collections/invoices/40000000-0000-4000-8000-000000000001/payments",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer valid",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: -1,
          idempotency_key: "11111111-1111-4111-8111-111111111111",
        }),
      },
    );
    assert.equal(res.status, 422);
    assert.equal(lastRpc, "list_invoices");
    res = await request("/api/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Bearer valid",
        "Content-Type": "application/json",
      },
      body: "{bad",
    });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, "REQUEST_ERROR");
    scopes = ["orders:read-own"];
    res = await request(
      "/api/v1/orders?distributor_id=10000000-0000-4000-8000-000000000002",
      { headers: { Authorization: "Bearer valid" } },
    );
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).data, [orders[0]]);
    res = await request("/api/v1/orders/40000000-0000-4000-8000-000000000002", {
      headers: { Authorization: "Bearer valid" },
    });
    assert.equal(res.status, 404);
    active = false;
    res = await request("/api/v1/orders", {
      headers: { Authorization: "Bearer valid" },
    });
    assert.equal(res.status, 403);
    res = await request("/openapi.json");
    assert.equal(res.status, 200);
    assert.equal((await res.json()).openapi, "3.1.0");
    res = await request("/unknown");
    assert.equal(res.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
