import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const ids = {
  admin: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  sales: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  account: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  assistant: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  customer: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  other: "ffffffff-ffff-4fff-8fff-ffffffffffff",
};
const product = "30000000-0000-4000-8000-000000000001";
const catalog = "20000000-0000-4000-8000-000000000001";
const zone = "10000000-0000-4000-8000-000000000001";
test("PostgreSQL: migración, reglas de negocio, atomicidad y RLS", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated,service_role;grant execute on function auth.uid() to authenticated;`,
    );
    const migration = await readFile(
      new URL(
        "../../supabase/migrations/202611180001_initial.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(
      migration.replace("create extension if not exists pgcrypto;", ""),
    );
    const fulfillmentMigration = await readFile(
      new URL(
        "../../supabase/migrations/202612140001_fulfillment_collections.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const executableFulfillmentMigration = fulfillmentMigration.replace(
      "create extension if not exists pgcrypto;",
      "",
    );
    await db.exec(executableFulfillmentMigration);
    await db.exec(executableFulfillmentMigration);
    const seed = await readFile(
      new URL("../../supabase/seed.sql", import.meta.url),
      "utf8",
    );
    await db.exec(seed);
    await db.exec(seed);
    for (const [name, id] of Object.entries(ids))
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        id,
        `${name}@example.test`,
      ]);
    for (const [name, role] of [
      ["admin", "ADMIN"],
      ["sales", "SALES_EXECUTIVE"],
      ["account", "ACCOUNTING_ANALYST"],
      ["assistant", "SALES_ASSISTANT"],
    ] as const)
      await db.query(
        "insert into profile_roles(profile_id,role_code) values($1,$2)",
        [ids[name], role],
      );
    const call = async (name: string, args: unknown[]) => {
      const result = await db.query<{
        value: any;
      }>(
        `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) as value`,
        args,
      );
      return result.rows[0]!.value;
    };
    const agreement = {
      payment_method: "CREDIT",
      discount_percentage: 10,
      credit_limit: 200,
      valid_from: "2020-01-01",
      catalog_ids: [catalog],
    };
    const distributor = await call("save_distributor", [
      ids.sales,
      JSON.stringify({
        profile_id: ids.customer,
        ruc: "20515108794",
        business_name: "Distribuidor Uno",
        address: "Lima",
        contact_name: "Compras",
        phone: "999999999",
        zone_id: zone,
        agreement,
      }),
    ]);
    const other = await call("save_distributor", [
      ids.sales,
      JSON.stringify({
        profile_id: ids.other,
        ruc: "20100070970",
        business_name: "Distribuidor Dos",
        address: "Lima",
        contact_name: "Compras",
        phone: "999999998",
        zone_id: zone,
        agreement,
      }),
    ]);
    const orderData = (method = "CREDIT", quantity = 2) =>
      JSON.stringify({
        payment_method: method,
        requested_delivery_date: "2099-01-01",
        items: [{ product_id: product, quantity }],
      });
    const stock = async () =>
      Number(
        (
          await db.query<{
            stock_simulated: number;
          }>("select stock_simulated from products where id=$1", [product])
        ).rows[0]!.stock_simulated,
      );
    let approved: any;
    let rejected: any;
    await t.test(
      "precios y descuento se calculan en PostgreSQL y se reserva stock",
      async () => {
        approved = await call("create_order", [ids.customer, orderData()]);
        assert.equal(Number(approved.subtotal), 100);
        assert.equal(Number(approved.total), 90);
        assert.equal(approved.status, "PENDING_CREDIT");
        assert.equal(await stock(), 998);
      },
    );
    await t.test(
      "pedido inválido revierte cabecera, detalles, stock y auditoría",
      async () => {
        const before = await stock();
        const count = (await db.query("select count(*) from orders")).rows;
        await assert.rejects(
          call("create_order", [ids.customer, orderData("CASH", 999999)]),
          /Stock insuficiente/,
        );
        assert.equal(await stock(), before);
        assert.deepEqual(
          (await db.query("select count(*) from orders")).rows,
          count,
        );
        const invalid = JSON.parse(orderData());
        invalid.items.push({
          product_id: "30000000-0000-4000-8000-000000000099",
          quantity: 1,
        });
        await assert.rejects(
          call("create_order", [ids.customer, JSON.stringify(invalid)]),
          /Producto o cantidad/,
        );
        assert.equal(await stock(), before);
      },
    );
    await t.test(
      "Ventas no puede aprobar crédito y el rechazo exige motivo",
      async () => {
        await assert.rejects(
          call("evaluate_credit", [ids.sales, approved.id, true, null]),
          /no autorizada/,
        );
        await assert.rejects(
          call("evaluate_credit", [ids.account, approved.id, false, ""]),
          /Motivo/,
        );
      },
    );
    await t.test("rechazo libera la reserva una sola vez", async () => {
      rejected = await call("create_order", [ids.customer, orderData()]);
      const before = await stock();
      const result = await call("evaluate_credit", [
        ids.account,
        rejected.id,
        false,
        "Revisión comercial",
      ]);
      assert.equal(result.status, "REJECTED");
      assert.equal(await stock(), before + 2);
      await assert.rejects(
        call("evaluate_credit", [ids.account, rejected.id, false, "Reintento"]),
        /no pendiente/,
      );
      assert.equal(await stock(), before + 2);
    });
    await t.test(
      "la aprobación compromete crédito y evita exceder el límite",
      async () => {
        await call("evaluate_credit", [ids.account, approved.id, true, null]);
        const second = await call("create_order", [
          ids.customer,
          orderData("CREDIT", 3),
        ]);
        await assert.rejects(
          call("evaluate_credit", [ids.account, second.id, true, null]),
          /crédito insuficiente/,
        );
        await call("evaluate_credit", [
          ids.account,
          second.id,
          false,
          "Crédito insuficiente",
        ]);
      },
    );
    await t.test(
      "deuda vencida impide aprobar y la evaluación conserva contexto",
      async () => {
        const order = await call("create_order", [ids.other, orderData()]);
        await call("set_simulated_finances", [
          ids.admin,
          other.id,
          JSON.stringify({ current_debt: 20, overdue_debt: 10 }),
        ]);
        await assert.rejects(
          call("evaluate_credit", [ids.account, order.id, true, null]),
          /Deuda vencida/,
        );
        const context = await call("credit_context", [ids.account, order.id]);
        assert.equal(Number(context.overdue_debt), 10);
        await call("evaluate_credit", [
          ids.account,
          order.id,
          false,
          "Deuda vencida",
        ]);
      },
    );
    await t.test(
      "formalización exige rol y estado; no descuenta stock nuevamente",
      async () => {
        await assert.rejects(
          call("formalize_order", [ids.customer, approved.id, "2099-01-02"]),
          /no autorizada/,
        );
        const before = await stock();
        const result = await call("formalize_order", [
          ids.assistant,
          approved.id,
          "2099-01-02",
        ]);
        assert.equal(result.status, "PENDING_DISPATCH");
        assert.equal(await stock(), before);
        await assert.rejects(
          call("formalize_order", [ids.assistant, approved.id, "2099-01-02"]),
          /pedido confirmado/,
        );
      },
    );
    await t.test(
      "despacho, documentos simulados, cobranza y pago virtual conservan el saldo",
      async () => {
        const dispatch = await call("create_dispatch", [
          ids.assistant,
          approved.id,
          "Distribución Colombina",
          "2099-01-03",
        ]);
        assert.equal(dispatch.status, "IN_TRANSIT");
        await assert.rejects(
          call("create_dispatch", [
            ids.customer,
            approved.id,
            "Transportista",
            "2099-01-03",
          ]),
          /no autorizada/,
        );
        const guide = await call("issue_shipping_guide", [
          ids.assistant,
          dispatch.id,
          "SIM-SUNAT-GUIA-TEST",
        ]);
        assert.equal(guide.is_simulated, true);
        assert.equal(guide.validation_status, "SIMULATED_ACCEPTED");
        assert.match(guide.validation_code, /^SIM-SUNAT-GUIA-/);
        const invoice = await call("issue_invoice", [
          ids.account,
          dispatch.id,
          "SIM-SUNAT-FACT-TEST",
        ]);
        assert.equal(invoice.is_simulated, true);
        assert.equal(invoice.validation_status, "SIMULATED_ACCEPTED");
        assert.equal(Number(invoice.amount), 90);
        const key = "11111111-1111-4111-8111-111111111111";
        const payment = await call("register_virtual_payment", [
          ids.account,
          invoice.id,
          50,
          key,
          "SIM-PAGO-TEST",
        ]);
        assert.equal(payment.status, "SIMULATED_APPROVED");
        assert.equal(Number(payment.balance_due), 40);
        assert.deepEqual(
          await call("register_virtual_payment", [
            ids.account,
            invoice.id,
            50,
            key,
            "SIM-PAGO-TEST",
          ]),
          payment,
        );
        await assert.rejects(
          call("register_virtual_payment", [
            ids.account,
            invoice.id,
            41,
            "22222222-2222-4222-8222-222222222222",
            "SIM-PAGO-OVERPAY",
          ]),
          /supera el saldo pendiente/,
        );
        const note = await call("issue_credit_note", [
          ids.account,
          invoice.id,
          10,
          "Ajuste comercial",
          "SIM-SUNAT-NC-TEST",
        ]);
        assert.equal(note.is_simulated, true);
        assert.equal(note.validation_status, "SIMULATED_ACCEPTED");
        assert.equal(Number(note.balance_due), 30);
        await assert.rejects(
          call("issue_credit_note", [
            ids.account,
            invoice.id,
            31,
            "Excede el saldo",
            "SIM-SUNAT-NC-OVERPAY",
          ]),
          /supera el saldo pendiente/,
        );
        const delivered = await call("confirm_delivery", [
          ids.assistant,
          dispatch.id,
        ]);
        assert.equal(delivered.order_status, "DELIVERED");
        await db.query("update invoices set due_date=current_date-1 where id=$1", [
          invoice.id,
        ]);
        const ownInvoices = await call("list_invoices", [
          ids.customer,
          false,
        ]);
        assert.equal(Number(ownInvoices[0].balance_due), 30);
        assert.equal(ownInvoices[0].is_simulated, true);
        const ownDispatches = await call("list_dispatches", [ids.customer]);
        assert.equal(ownDispatches.length, 1);
        assert.equal(ownDispatches[0].guide.guide_number, guide.guide_number);
        assert.equal(ownDispatches[0].invoice.invoice_number, invoice.invoice_number);
        const collectionRows = await call("list_invoices", [
          ids.account,
          true,
        ]);
        assert.equal(collectionRows.length, 1);
        const report = await call("collection_report", [ids.account]);
        assert.equal(Number(report.outstanding_amount), 30);
        assert.equal(Number(report.overdue_amount), 30);
        const notification = await call("create_collection_notification", [
          ids.account,
          distributor.id,
          invoice.id,
          "Recordatorio simulado de pago",
        ]);
        assert.equal(notification.status, "QUEUED_SIMULATED");
        const notifications = await call("list_collection_notifications", [
          ids.account,
        ]);
        assert.equal(notifications.length, 1);
        const followup = await call("create_order", [
          ids.customer,
          orderData("CREDIT", 4),
        ]);
        const credit = await call("credit_context", [
          ids.account,
          followup.id,
        ]);
        assert.equal(Number(credit.invoiced_debt), 30);
        assert.equal(Number(credit.overdue_invoiced_debt), 30);
        await assert.rejects(
          call("evaluate_credit", [ids.account, followup.id, true, null]),
          /crédito insuficiente/,
        );
        await call("evaluate_credit", [
          ids.account,
          followup.id,
          false,
          "Crédito insuficiente",
        ]);
      },
    );
    await t.test(
      "acuerdos conservan historial y pedidos conservan precio anterior",
      async () => {
        await call("save_distributor", [
          ids.sales,
          JSON.stringify({
            agreement: { ...agreement, discount_percentage: 20 },
          }),
          distributor.id,
        ]);
        const history = await db.query(
          "select status from commercial_agreements where distributor_id=$1",
          [distributor.id],
        );
        assert.equal(history.rows.length, 2);
        const items = await db.query<{
          total: string;
        }>("select total from order_items where order_id=$1", [approved.id]);
        assert.equal(Number(items.rows[0]!.total), 90);
      },
    );
    await t.test(
      "catálogo excluye productos no pactados y pedido no puede incluirlos",
      async () => {
        const hidden = await call("save_resource", [
          ids.admin,
          "products",
          JSON.stringify({
            sku: "HIDDEN",
            name: "Oculto",
            category: "Test",
            base_price: 10,
            stock_simulated: 10,
          }),
        ]);
        const result = await call("get_catalog", [ids.customer]);
        assert.equal(
          result.products.some((v: any) => v.id === hidden.id),
          false,
        );
        const data = JSON.parse(orderData());
        data.items = [{ product_id: hidden.id, quantity: 1 }];
        await assert.rejects(
          call("create_order", [ids.customer, JSON.stringify(data)]),
          /fuera del catálogo/,
        );
      },
    );
    await t.test(
      "RLS aísla pedidos y bloquea escrituras y RPC de otro actor",
      async () => {
        await db.exec(
          `set role authenticated;set request.jwt.claim.sub='${ids.other}'`,
        );
        try {
          const orders = await db.query<{
            distributor_id: string;
          }>("select * from orders");
          assert.ok(orders.rows.length > 0);
          assert.ok(orders.rows.every((o) => o.distributor_id === other.id));
          const items = await db.query(
            "select * from order_items where order_id=$1",
            [approved.id],
          );
          assert.equal(items.rows.length, 0);
          assert.equal((await db.query("select * from invoices")).rows.length, 0);
          assert.equal((await db.query("select * from dispatches")).rows.length, 0);
          await assert.rejects(
            db.query("update profiles set status=$1 where id=$2", [
              "ACTIVE",
              ids.admin,
            ]),
            /permission denied/,
          );
          await assert.rejects(
            call("create_order", [ids.customer, orderData()]),
            /permission denied/,
          );
          assert.equal(
            (await db.query("select * from products")).rows.length,
            0,
          );
        } finally {
          await db.exec("reset role;reset request.jwt.claim.sub");
        }
        await db.exec(
          `set role authenticated;set request.jwt.claim.sub='${ids.customer}'`,
        );
        try {
          assert.equal((await db.query("select * from invoices")).rows.length, 1);
          assert.equal((await db.query("select * from dispatches")).rows.length, 1);
          assert.equal((await db.query("select * from payments")).rows.length, 1);
          assert.equal((await db.query("select * from credit_notes")).rows.length, 1);
        } finally {
          await db.exec("reset role;reset request.jwt.claim.sub");
        }
      },
    );
    await t.test(
      "baja bloqueada por deuda o pedidos, baja válida revoca acceso",
      async () => {
        await assert.rejects(
          call("deactivate_distributor", [ids.sales, distributor.id]),
          /sin deuda ni pedidos/,
        );
        await assert.rejects(
          call("deactivate_distributor", [ids.sales, other.id]),
          /sin deuda ni pedidos/,
        );
        await call("set_simulated_finances", [
          ids.admin,
          other.id,
          JSON.stringify({ current_debt: 0, overdue_debt: 0 }),
        ]);
        const result = await call("deactivate_distributor", [
          ids.sales,
          other.id,
        ]);
        assert.equal(result.status, "INACTIVE");
        await assert.rejects(
          call("create_order", [ids.other, orderData()]),
          /no autorizada/,
        );
      },
    );
    await t.test(
      "navegación combina asignación de menú y permiso efectivo",
      async () => {
        const navigation = await call("get_navigation", [ids.sales]);
        assert.ok(navigation.some((m: any) => m.code === "distributors"));
        assert.ok(!navigation.some((m: any) => m.code === "credit"));
        const distributorNavigation = await call("get_navigation", [
          ids.customer,
        ]);
        assert.ok(distributorNavigation.some((m: any) => m.code === "account"));
        assert.ok(
          distributorNavigation.some((m: any) => m.code === "dispatch"),
        );
        const accountingNavigation = await call("get_navigation", [
          ids.account,
        ]);
        assert.ok(accountingNavigation.some((m: any) => m.code === "dispatch"));
        const home = (
          await db.query<{ id: string }>(
            "select id from menus where code='home'",
          )
        ).rows[0]!.id;
        const menu = (
          await db.query<{ id: string }>(
            "select id from menus where code='distributors'",
          )
        ).rows[0]!.id;
        const creditMenu = (
          await db.query<{ id: string }>(
            "select id from menus where code='credit'",
          )
        ).rows[0]!.id;
        await assert.rejects(
          call("configure_role_access", [
            ids.sales,
            "SALES_EXECUTIVE",
            ["distributors:read"],
            [home, menu],
          ]),
          /no autorizada/,
        );
        await assert.rejects(
          call("configure_role_access", [
            ids.admin,
            "SALES_EXECUTIVE",
            ["distributors:read"],
            [home, creditMenu],
          ]),
          /requiere un permiso/,
        );
        await assert.rejects(
          call("configure_role_access", [
            ids.admin,
            "DISTRIBUTOR",
            ["credit:approve"],
            [home],
          ]),
          /incompatibles/,
        );
        await assert.rejects(
          call("configure_role_access", [
            ids.admin,
            "SALES_EXECUTIVE",
            ["*"],
            [home],
          ]),
          /incompatibles/,
        );
        await assert.rejects(
          call("configure_role_access", [ids.admin, "ADMIN", ["*"], [home]]),
          /administrador es fijo/,
        );
        await call("configure_role_access", [
          ids.admin,
          "SALES_EXECUTIVE",
          ["distributors:read"],
          [home],
        ]);
        assert.ok(
          !(await call("get_navigation", [ids.sales])).some(
            (m: any) => m.code === "distributors",
          ),
        );
        assert.equal(
          await call("has_scope", [ids.sales, "distributors:read"]),
          true,
        );
        assert.equal(
          await call("has_scope", [ids.sales, "distributors:create"]),
          false,
        );
        await assert.rejects(
          call("configure_role_access", [
            ids.admin,
            "ACCOUNTING_ANALYST",
            ["credit:approve"],
            [home],
          ]),
          /consulta asociados/,
        );
        await assert.rejects(
          call("configure_role_access", [
            ids.admin,
            "DISTRIBUTOR",
            ["orders:create"],
            [home],
          ]),
          /consulta asociados/,
        );
        const initialScopes = [
          "distributors:read",
          "distributors:create",
          "distributors:update",
          "distributors:deactivate",
        ];
        await call("configure_role_access", [
          ids.admin,
          "SALES_EXECUTIVE",
          initialScopes,
          [home, menu],
        ]);
        await call("configure_menu", [
          ids.admin,
          menu,
          JSON.stringify({ active: false }),
        ]);
        assert.ok(
          !(await call("get_navigation", [ids.sales])).some(
            (m: any) => m.code === "distributors",
          ),
        );
        await call("configure_menu", [
          ids.admin,
          menu,
          JSON.stringify({ active: true, title: "Distribuidores" }),
        ]);
        await assert.rejects(
          call("configure_menu", [
            ids.admin,
            home,
            JSON.stringify({ active: false }),
          ]),
          /permanecer activos/,
        );
        await assert.rejects(
          call("configure_role_access", [ids.admin, "SALES_EXECUTIVE", [], []]),
          /Inicio es obligatorio/,
        );
        const audit = await db.query(
          "select * from audit_logs where action='CONFIGURE_ACCESS'",
        );
        assert.ok(audit.rows.length >= 2);
      },
    );
    await t.test(
      "roles internos múltiples acumulan navegación sin duplicados",
      async () => {
        await db.query(
          "insert into profile_roles(profile_id,role_code) values($1,'SALES_ASSISTANT')",
          [ids.sales],
        );
        const navigation = await call("get_navigation", [ids.sales]);
        assert.ok(navigation.some((m: any) => m.code === "formalize"));
        assert.equal(
          navigation.filter((m: any) => m.code === "home").length,
          1,
        );
        await db.query(
          "delete from profile_roles where profile_id=$1 and role_code='SALES_ASSISTANT'",
          [ids.sales],
        );
      },
    );
    await t.test(
      "administración valida roles y protege cuenta del administrador",
      async () => {
        await assert.rejects(
          call("configure_profile", [
            ids.admin,
            ids.admin,
            JSON.stringify({ roles: ["SALES_ASSISTANT"] }),
          ]),
          /propios permisos/,
        );
        await assert.rejects(
          call("configure_profile", [
            ids.admin,
            ids.customer,
            JSON.stringify({ roles: ["ADMIN"] }),
          ]),
          /mediante su baja/,
        );
        const resource = await call("save_resource", [
          ids.admin,
          "zones",
          JSON.stringify({ name: "Lima" }),
        ]);
        assert.equal(resource.name, "Lima");
        await assert.rejects(
          call("save_resource", [
            ids.sales,
            "zones",
            JSON.stringify({ name: "No permitido" }),
          ]),
          /no autorizada/,
        );
      },
    );
  } finally {
    await db.close();
  }
});
