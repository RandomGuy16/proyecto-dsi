import type { SupabaseClient } from "@supabase/supabase-js";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { ApiError, databaseError, success, type Principal } from "./core.js";
export async function loadPrincipal(
  db: SupabaseClient,
  id: string,
): Promise<Principal> {
  const profile = await db
    .from("profiles")
    .select("id,status")
    .eq("id", id)
    .maybeSingle();
  if (profile.error) databaseError(profile.error);
  if (!profile.data || profile.data.status !== "ACTIVE")
    throw new ApiError(
      403,
      "INACTIVE_PROFILE",
      "Perfil inexistente o inactivo",
    );
  const roles = await db
    .from("profile_roles")
    .select("role_code,roles(level,role_scopes(scope))")
    .eq("profile_id", id);
  if (roles.error) databaseError(roles.error);
  const rows = roles.data as unknown as {
    role_code: string;
    roles: {
      level: number;
      role_scopes: {
        scope: string;
      }[];
    };
  }[];
  return {
    id,
    roles: rows.map((r) => r.role_code),
    scopes: [
      ...new Set(rows.flatMap((r) => r.roles.role_scopes.map((s) => s.scope))),
    ],
    level: Math.max(0, ...rows.map((r) => r.roles.level)),
  };
}
export function authenticate(db: SupabaseClient): RequestHandler {
  return async (req, _res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? "");
    if (!match)
      throw new ApiError(401, "UNAUTHORIZED", "Token Bearer obligatorio");
    const { data, error } = await db.auth.getUser(match[1]);
    if (error || !data.user)
      throw new ApiError(401, "UNAUTHORIZED", "Sesión inválida o vencida");
    req.principal = await loadPrincipal(db, data.user.id);
    next();
  };
}
export function authRoutes(
  db: SupabaseClient,
  publicClient: () => SupabaseClient,
  passwordRecoveryRedirectUrl: string,
) {
  const r = Router();
  r.post("/login", async (req, res) => {
    const body = z
      .object({ email: z.email(), password: z.string().min(1).max(200) })
      .strict()
      .parse(req.body);
    const client = publicClient();
    const { data, error } = await client.auth.signInWithPassword(body);
    if (error || !data.user || !data.session)
      throw new ApiError(401, "INVALID_CREDENTIALS", "Credenciales inválidas");
    const principal = await loadPrincipal(db, data.user.id);
    success(res, { session: data.session, user: principal });
  });
  r.post("/refresh", async (req, res) => {
    const { refresh_token } = z
      .object({ refresh_token: z.string().min(1).max(4096) })
      .strict()
      .parse(req.body);
    const { data, error } = await publicClient().auth.refreshSession({
      refresh_token,
    });
    if (error || !data.user || !data.session)
      throw new ApiError(401, "INVALID_SESSION", "Sesión inválida");
    await loadPrincipal(db, data.user.id);
    success(res, { session: data.session });
  });
  r.post("/password-recovery", async (req, res) => {
    const { email } = z
      .object({ email: z.email() })
      .strict()
      .parse(req.body);
    const { error } = await publicClient().auth.resetPasswordForEmail(email, {
      redirectTo: passwordRecoveryRedirectUrl,
    });
    if (error)
      throw new ApiError(
        502,
        "AUTH_ERROR",
        "No se pudo solicitar el correo de recuperación. Intenta nuevamente.",
      );
    // La respuesta es igual para cualquier correo para no revelar cuentas.
    success(res, {
      message:
        "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
    });
  });
  r.post("/password-recovery/complete", async (req, res) => {
    const { access_token, refresh_token, password } = z
      .object({ password: z.string().min(12).max(128) })
      .extend({
        access_token: z.string().min(1).max(4096),
        refresh_token: z.string().min(1).max(4096),
      })
      .strict()
      .parse(req.body);
    const client = publicClient();
    const session = await client.auth.setSession({ access_token, refresh_token });
    if (session.error || !session.data.session)
      throw new ApiError(
        401,
        "UNAUTHORIZED",
        "El enlace de recuperación expiró o ya no es válido",
      );
    const updated = await client.auth.updateUser({ password });
    if (updated.error)
      throw new ApiError(
        502,
        "AUTH_ERROR",
        "No se pudo actualizar la contraseña. Solicita un nuevo enlace.",
      );
    success(res, { message: "Contraseña actualizada correctamente." });
  });
  r.get("/me", authenticate(db), async (req, res) => {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", req.principal.id)
      .single();
    if (error) databaseError(error);
    success(res, { ...data, ...req.principal });
  });
  r.post("/logout", authenticate(db), async (req, res) => {
    const token = req.headers.authorization!.slice(7);
    const { error } = await db.auth.admin.signOut(token, "global");
    if (error)
      throw new ApiError(502, "AUTH_ERROR", "No se pudo cerrar la sesión");
    res.status(204).end();
  });
  return r;
}
