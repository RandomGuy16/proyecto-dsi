import { Router } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  ApiError,
  authorize,
  can,
  databaseError,
  date,
  idOf,
  pageOf,
  rpc,
  success,
  uuid,
} from "../core.js";
export const orderSchema = z
  .object({
    payment_method: z.enum(["CASH", "CREDIT"]),
    requested_delivery_date: date,
    items: z
      .array(
        z
          .object({
            product_id: uuid,
            quantity: z.number().int().positive().max(1000000),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict()
  .refine(
    (v) => new Set(v.items.map((i) => i.product_id)).size === v.items.length,
    "Productos duplicados",
  );
const statuses = z.enum([
  "PENDING_CREDIT",
  "CONFIRMED",
  "REJECTED",
  "PENDING_DISPATCH",
  "IN_DISPATCH",
  "DELIVERED",
]);
export function orderRoutes(db: SupabaseClient) {
  const r = Router();
  r.post("/", authorize("orders:create"), async (req, res) =>
    success(
      res,
      await rpc(db, "create_order", {
        p_actor: req.principal.id,
        p_data: orderSchema.parse(req.body),
      }),
      201,
    ),
  );
  r.get("/", async (req, res) => {
    if (
      !can(req.principal, "orders:read") &&
      !can(req.principal, "orders:read-own")
    )
      throw new ApiError(403, "FORBIDDEN", "Permiso insuficiente");
    const p = pageOf(req);
    const filter = z
      .object({
        status: statuses.optional(),
        from: date.optional(),
        to: date.optional(),
        distributor_id: uuid.optional(),
      })
      .parse(req.query);
    let query = db
      .from("orders")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(p.from, p.to);
    if (!can(req.principal, "orders:read")) {
      const { data, error } = await db
        .from("distributors")
        .select("id")
        .eq("profile_id", req.principal.id)
        .eq("status", "ACTIVE")
        .maybeSingle();
      if (error) databaseError(error);
      if (!data)
        throw new ApiError(403, "FORBIDDEN", "Distribuidor activo requerido");
      query = query.eq("distributor_id", data.id);
    } else if (filter.distributor_id)
      query = query.eq("distributor_id", filter.distributor_id);
    if (filter.status) query = query.eq("status", filter.status);
    if (filter.from)
      query = query.gte("created_at", `${filter.from}T00:00:00Z`);
    if (filter.to)
      query = query.lte("created_at", `${filter.to}T23:59:59.999999Z`);
    const { data, error, count } = await query;
    if (error) databaseError(error);
    res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
  });
  r.get("/:id", async (req, res) => {
    if (
      !can(req.principal, "orders:read") &&
      !can(req.principal, "orders:read-own")
    )
      throw new ApiError(403, "FORBIDDEN", "Permiso insuficiente");
    let query = db
      .from("orders")
      .select("*,order_items(*)")
      .eq("id", idOf(req));
    if (!can(req.principal, "orders:read")) {
      const { data, error } = await db
        .from("distributors")
        .select("id")
        .eq("profile_id", req.principal.id)
        .eq("status", "ACTIVE")
        .maybeSingle();
      if (error) databaseError(error);
      if (!data)
        throw new ApiError(403, "FORBIDDEN", "Distribuidor activo requerido");
      query = query.eq("distributor_id", data.id);
    }
    const { data, error } = await query.maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new ApiError(404, "NOT_FOUND", "Pedido no encontrado");
    success(res, data);
  });
  r.post(
    "/:id/approve-credit",
    authorize("credit:approve"),
    async (req, res) => {
      z.object({})
        .strict()
        .parse(req.body ?? {});
      success(
        res,
        await rpc(db, "evaluate_credit", {
          p_actor: req.principal.id,
          p_id: idOf(req),
          p_approve: true,
        }),
      );
    },
  );
  r.post("/:id/reject-credit", authorize("credit:reject"), async (req, res) => {
    const { reason } = z
      .object({ reason: z.string().trim().min(1).max(1000) })
      .strict()
      .parse(req.body);
    success(
      res,
      await rpc(db, "evaluate_credit", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_approve: false,
        p_reason: reason,
      }),
    );
  });
  r.post("/:id/formalize", authorize("orders:formalize"), async (req, res) => {
    const body = z
      .object({ confirmed_delivery_date: date })
      .strict()
      .parse(req.body);
    success(
      res,
      await rpc(db, "formalize_order", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_date: body.confirmed_delivery_date,
      }),
    );
  });
  return r;
}
export function creditRoutes(db: SupabaseClient) {
  const r = Router();
  r.use(authorize("credit:read"));
  r.get("/pending", async (req, res) => {
    const p = pageOf(req);
    const { data, error, count } = await db
      .from("orders")
      .select(
        "*,distributors(id,business_name,ruc,current_debt,overdue_debt)",
        { count: "exact" },
      )
      .eq("status", "PENDING_CREDIT")
      .order("created_at")
      .range(p.from, p.to);
    if (error) databaseError(error);
    res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
  });
  r.get("/:id", async (req, res) =>
    success(
      res,
      await rpc(db, "credit_context", {
        p_actor: req.principal.id,
        p_id: idOf(req),
      }),
    ),
  );
  return r;
}
export function catalogRoutes(db: SupabaseClient) {
  const r = Router();
  r.use(authorize("catalog:read"));
  r.get("/", async (req, res) => {
    const q = z
      .object({
        search: z.string().max(100).optional(),
        category: z.string().max(100).optional(),
      })
      .parse(req.query);
    const p = pageOf(req);
    const catalog = (await rpc(db, "get_catalog", {
      p_actor: req.principal.id,
    })) as {
      products: {
        id: string;
        name: string;
        category: string;
      }[];
    };
    const products = catalog.products.filter(
      (v) =>
        (!q.search ||
          v.name.toLocaleLowerCase().includes(q.search.toLocaleLowerCase())) &&
        (!q.category || v.category === q.category),
    );
    res.json({
      data: { ...catalog, products: products.slice(p.from, p.to + 1) },
      meta: { page: p.page, limit: p.limit, total: products.length },
    });
  });
  r.get("/:id", async (req, res) => {
    const id = idOf(req);
    const catalog = (await rpc(db, "get_catalog", {
      p_actor: req.principal.id,
    })) as {
      products: {
        id: string;
      }[];
    };
    const product = catalog.products.find((v) => v.id === id);
    if (!product)
      throw new ApiError(404, "NOT_FOUND", "Producto no encontrado");
    success(res, product);
  });
  return r;
}
