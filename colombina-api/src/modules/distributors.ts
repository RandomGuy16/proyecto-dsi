import { Router } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  authorize,
  databaseError,
  idOf,
  pageOf,
  rpc,
  success,
  textField,
  uuid,
  date,
  ApiError,
} from "../core.js";
export function validRuc(value: string) {
  if (
    !/^\d{11}$/.test(value) ||
    !["10", "15", "16", "17", "20"].includes(value.slice(0, 2))
  )
    return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const result =
    11 - (weights.reduce((sum, w, i) => sum + Number(value[i]) * w, 0) % 11);
  const check = result === 10 ? 0 : result === 11 ? 1 : result;
  return check === Number(value[10]);
}
export const agreementSchema = z
  .object({
    payment_method: z.enum(["CASH", "CREDIT"]),
    discount_percentage: z.number().min(0).max(100).multipleOf(0.01),
    credit_limit: z.number().min(0).max(999999999999).multipleOf(0.01),
    valid_from: date,
    valid_until: date.nullable().optional(),
    catalog_ids: z
      .array(uuid)
      .min(1)
      .max(100)
      .refine((a) => new Set(a).size === a.length, "Catálogos duplicados"),
  })
  .strict()
  .refine(
    (a) => !a.valid_until || a.valid_until >= a.valid_from,
    "Vigencia inválida",
  );
const fields = {
  business_name: textField,
  address: textField,
  contact_name: textField,
  phone: z.string().trim().min(6).max(30),
  zone_id: uuid,
};
const create = z
  .object({
    ...fields,
    profile_id: uuid,
    ruc: z.string().refine(validRuc, "RUC inválido"),
    agreement: agreementSchema,
  })
  .strict();
const patch = z
  .object({ ...fields, agreement: agreementSchema })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Debe indicar cambios");
const select =
  "*,zones(name),commercial_agreements(*,agreement_catalogs(catalog_id))";
export function distributorRoutes(db: SupabaseClient) {
  const r = Router();
  r.get("/", authorize("distributors:read"), async (req, res) => {
    const p = pageOf(req);
    const q = z
      .object({
        ruc: z
          .string()
          .regex(/^\d{1,11}$/)
          .optional(),
        business_name: z.string().max(100).optional(),
        zone_id: uuid.optional(),
        status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      })
      .parse(req.query);
    let query = db
      .from("distributors")
      .select("*,zones(name)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(p.from, p.to);
    if (q.ruc) query = query.like("ruc", `${q.ruc}%`);
    if (q.business_name)
      query = query.ilike(
        "business_name",
        `%${q.business_name.replace(/[%_\\]/g, "\\$&")}%`,
      );
    if (q.zone_id) query = query.eq("zone_id", q.zone_id);
    if (q.status) query = query.eq("status", q.status);
    const { data, error, count } = await query;
    if (error) databaseError(error);
    res.json({ data, meta: { page: p.page, limit: p.limit, total: count } });
  });
  r.get("/options", authorize("distributors:read"), async (_req, res) => {
    const [zones, catalogs, profiles] = await Promise.all([
      db.from("zones").select("id,name").order("name"),
      db
        .from("catalogs")
        .select("id,name")
        .eq("status", "ACTIVE")
        .order("name"),
      db
        .from("profiles")
        .select(
          "id,full_name,email,distributors(id),profile_roles!profile_roles_profile_id_fkey!inner(role_code)",
        )
        .eq("status", "ACTIVE")
        .eq("profile_roles.role_code", "DISTRIBUTOR")
        .order("full_name"),
    ]);
    for (const result of [zones, catalogs, profiles])
      if (result.error) databaseError(result.error);
    success(res, {
      zones: zones.data,
      catalogs: catalogs.data,
      profiles: profiles.data?.filter(
        (p) => !p.distributors || p.distributors.length === 0,
      ),
    });
  });
  r.get("/:id", authorize("distributors:read"), async (req, res) => {
    const { data, error } = await db
      .from("distributors")
      .select(select)
      .eq("id", idOf(req))
      .maybeSingle();
    if (error) databaseError(error);
    if (!data)
      throw new ApiError(404, "NOT_FOUND", "Distribuidor no encontrado");
    success(res, data);
  });
  r.post("/", authorize("distributors:create"), async (req, res) =>
    success(
      res,
      await rpc(db, "save_distributor", {
        p_actor: req.principal.id,
        p_data: create.parse(req.body),
      }),
      201,
    ),
  );
  r.patch("/:id", authorize("distributors:update"), async (req, res) =>
    success(
      res,
      await rpc(db, "save_distributor", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_data: patch.parse(req.body),
      }),
    ),
  );
  r.get("/:id/agreements", authorize("distributors:read"), async (req, res) => {
    const { data, error } = await db
      .from("commercial_agreements")
      .select("*,agreement_catalogs(catalog_id)")
      .eq("distributor_id", idOf(req))
      .order("created_at", { ascending: false });
    if (error) databaseError(error);
    success(res, data);
  });
  r.post(
    "/:id/deactivate",
    authorize("distributors:deactivate"),
    async (req, res) =>
      success(
        res,
        await rpc(db, "deactivate_distributor", {
          p_actor: req.principal.id,
          p_id: idOf(req),
        }),
      ),
  );
  return r;
}
