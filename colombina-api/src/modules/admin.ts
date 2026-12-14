import { Router } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  ApiError,
  authorize,
  databaseError,
  idOf,
  pageOf,
  rpc,
  success,
  textField,
  uuid,
} from "../core.js";
export const roleCode = z.enum([
  "ADMIN",
  "SALES_EXECUTIVE",
  "ACCOUNTING_ANALYST",
  "SALES_ASSISTANT",
  "DISTRIBUTOR",
]);
const roleList = z
  .array(roleCode)
  .min(1)
  .max(5)
  .refine((v) => new Set(v).size === v.length, "Roles duplicados")
  .refine(
    (v) => !v.includes("DISTRIBUTOR") || v.length === 1,
    "Distribuidor requiere rol exclusivo",
  );
const profilePatch = z
  .object({
    full_name: textField.optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    roles: roleList.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Debe indicar cambios");
const product = z
  .object({
    sku: textField,
    name: textField,
    description: z.string().max(3000).optional(),
    category: textField,
    base_price: z.number().min(0).max(999999999).multipleOf(0.01),
    stock_simulated: z.number().int().min(0).max(100000000),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  })
  .strict();
const catalog = z
  .object({
    name: textField,
    description: z.string().max(3000).optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  })
  .strict();
export function adminRoutes(db: SupabaseClient) {
  const r = Router();
  r.use(authorize("*"));
  r.get("/roles", async (_req, res) => {
    const { data, error } = await db
      .from("roles")
      .select("*,role_scopes(scope)")
      .order("level", { ascending: false });
    if (error) databaseError(error);
    success(res, data);
  });
  r.get("/users", async (req, res) => {
    const p = pageOf(req);
    const { data, error, count } = await db
      .from("profiles")
      .select("*,profile_roles!profile_roles_profile_id_fkey(role_code)", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(p.from, p.to);
    if (error) databaseError(error);
    res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
  });
  r.post("/users", async (req, res) => {
    const body = z
      .object({
        email: z.email(),
        password: z.string().min(12).max(128),
        full_name: textField,
        roles: roleList,
      })
      .strict()
      .parse(req.body);
    const { data, error } = await db.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { full_name: body.full_name },
    });
    if (error || !data.user)
      throw new ApiError(
        422,
        "AUTH_USER_ERROR",
        "No se pudo crear el usuario. Verifica el correo y la política de contraseña.",
      );
    try {
      const profile = await rpc(db, "configure_profile", {
        p_actor: req.principal.id,
        p_id: data.user.id,
        p_data: { roles: body.roles },
      });
      success(res, profile, 201);
    } catch (error) {
      const cleanup = await db.auth.admin.deleteUser(data.user.id);
      if (cleanup.error)
        console.error({
          event: "USER_PROVISIONING_CLEANUP_FAILED",
          userId: data.user.id,
        });
      throw error;
    }
  });
  r.patch("/users/:id", async (req, res) =>
    success(
      res,
      await rpc(db, "configure_profile", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_data: profilePatch.parse(req.body),
      }),
    ),
  );
  for (const [path, schema] of [
    ["products", product],
    ["catalogs", catalog],
    ["zones", z.object({ name: textField }).strict()],
  ] as const) {
    r.get(`/${path}`, async (req, res) => {
      const p = pageOf(req);
      const { data, error, count } = await db
        .from(path)
        .select("*", { count: "exact" })
        .order("name")
        .range(p.from, p.to);
      if (error) databaseError(error);
      res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
    });
    r.post(`/${path}`, async (req, res) =>
      success(
        res,
        await rpc(db, "save_resource", {
          p_actor: req.principal.id,
          p_resource: path,
          p_data: schema.parse(req.body),
        }),
        201,
      ),
    );
    r.patch(`/${path}/:id`, async (req, res) => {
      const body = schema
        .partial()
        .strict()
        .refine((v) => Object.keys(v).length > 0)
        .parse(req.body);
      success(
        res,
        await rpc(db, "save_resource", {
          p_actor: req.principal.id,
          p_resource: path,
          p_id: idOf(req),
          p_data: body,
        }),
      );
    });
  }
  r.get("/catalogs/:id/products", async (req, res) => {
    const id = idOf(req);
    const [products, selected] = await Promise.all([
      db.from("products").select("*").order("name").limit(1000),
      db.from("catalog_products").select("product_id").eq("catalog_id", id),
    ]);
    if (products.error) databaseError(products.error);
    if (selected.error) databaseError(selected.error);
    success(res, {
      products: products.data,
      selected: selected.data?.map((p) => p.product_id),
    });
  });
  r.put("/catalogs/:id/products", async (req, res) => {
    const body = z
      .object({
        product_ids: z
          .array(uuid)
          .max(1000)
          .refine((v) => new Set(v).size === v.length),
      })
      .strict()
      .parse(req.body);
    success(
      res,
      await rpc(db, "set_catalog_products", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_products: body.product_ids,
      }),
    );
  });
  r.patch("/distributors/:id/finances", async (req, res) => {
    const body = z
      .object({
        current_debt: z.number().min(0).max(999999999999).multipleOf(0.01),
        overdue_debt: z.number().min(0).max(999999999999).multipleOf(0.01),
      })
      .strict()
      .refine((v) => v.overdue_debt <= v.current_debt)
      .parse(req.body);
    success(
      res,
      await rpc(db, "set_simulated_finances", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_data: body,
      }),
    );
  });
  r.get("/audit-logs", async (req, res) => {
    const p = pageOf(req);
    const q = z
      .object({
        entity_type: z
          .enum([
            "distributors",
            "orders",
            "profiles",
            "products",
            "catalogs",
            "zones",
            "roles",
            "menus",
            "dispatches",
            "shipping_guides",
            "invoices",
            "payments",
            "credit_notes",
            "collection_notifications",
          ])
          .optional(),
        entity_id: uuid.optional(),
      })
      .parse(req.query);
    let query = db
      .from("audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(p.from, p.to);
    if (q.entity_type) query = query.eq("entity_type", q.entity_type);
    if (q.entity_id) query = query.eq("entity_id", q.entity_id);
    const { data, error, count } = await query;
    if (error) databaseError(error);
    res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
  });
  return r;
}
