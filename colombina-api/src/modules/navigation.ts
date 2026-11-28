import { Router } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  authorize,
  databaseError,
  idOf,
  rpc,
  success,
  textField,
  uuid,
} from "../core.js";
import { roleCode } from "./admin.js";

export function navigationRoutes(db: SupabaseClient) {
  const router = Router();
  router.get("/", async (req, res) =>
    success(
      res,
      await rpc(db, "get_navigation", { p_actor: req.principal.id }),
    ),
  );
  return router;
}
export function accessRoutes(db: SupabaseClient) {
  const router = Router();
  router.use(authorize("*"));
  router.get("/access-model", async (_req, res) => {
    const [roles, scopes, menus] = await Promise.all([
      db
        .from("roles")
        .select("*,role_scopes(scope),role_menus(menu_id)")
        .order("level", { ascending: false }),
      db.from("scopes").select("*").order("code"),
      db.from("menus").select("*,menu_scopes(scope)").order("sort_order"),
    ]);
    for (const result of [roles, scopes, menus])
      if (result.error) databaseError(result.error);
    success(res, { roles: roles.data, scopes: scopes.data, menus: menus.data });
  });
  router.put("/roles/:code/access", async (req, res) => {
    const role = roleCode.parse(req.params.code);
    const data = z
      .object({
        scopes: z.array(z.string().min(1).max(100)).max(100),
        menu_ids: z.array(uuid).max(100),
      })
      .strict()
      .parse(req.body);
    success(
      res,
      await rpc(db, "configure_role_access", {
        p_actor: req.principal.id,
        p_role: role,
        p_scopes: data.scopes,
        p_menus: data.menu_ids,
      }),
    );
  });
  router.patch("/menus/:id", async (req, res) => {
    const data = z
      .object({
        title: textField,
        icon: z.enum([
          "grid",
          "users",
          "store",
          "bag",
          "credit",
          "check",
          "settings",
          "box",
          "map",
          "history",
          "shield",
        ]),
        sort_order: z.number().int().min(0).max(10000),
        active: z.boolean(),
      })
      .partial()
      .strict()
      .refine((v) => Object.keys(v).length > 0)
      .parse(req.body);
    success(
      res,
      await rpc(db, "configure_menu", {
        p_actor: req.principal.id,
        p_id: idOf(req),
        p_data: data,
      }),
    );
  });
  return router;
}
