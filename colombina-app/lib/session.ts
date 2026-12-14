import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Menu, Profile } from "./types";
export const apiBase = () =>
  (
    process.env.COLOMBINA_API_URL ??
    process.env.API_URL ??
    "http://localhost:4000"
  ).replace(/\/$/, "");
export async function portalSession(next = "/portal") {
  const store = await cookies();
  const token = store.get("col_access")?.value;
  if (!token)
    redirect(
      store.has("col_refresh")
        ? "/renovar?next=" + encodeURIComponent(next)
        : "/login",
    );
  try {
    const [me, nav] = await Promise.all(
      ["auth/me", "navigation"].map((path) =>
        fetch(apiBase() + "/api/v1/" + path, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        }),
      ),
    );
    if (me.status === 401 || nav.status === 401)
      redirect("/renovar?next=" + encodeURIComponent(next));
    if (me.status === 403 || nav.status === 403)
      return {
        error:
          "Tu perfil está inactivo o no tiene acceso. Contacta al administrador.",
      } as const;
    if (!me.ok || !nav.ok)
      return {
        error: "No pudimos cargar tu acceso al portal. Intenta nuevamente.",
      } as const;
    return {
      profile: (await me.json()).data as Profile,
      menus: (await nav.json()).data as Menu[],
    } as const;
  } catch (error) {
    if (error instanceof Error && error.message.includes("NEXT_REDIRECT"))
      throw error;
    return {
      error:
        "No hay conexión con el servicio comercial. Verifica que la API esté disponible.",
    } as const;
  }
}
