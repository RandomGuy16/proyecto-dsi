import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { apiBase } from "@/lib/session";
export const runtime = "nodejs";
const refreshing = new Map<string, Promise<Response>>();
async function renew(token: string) {
  let pending = refreshing.get(token);
  if (!pending) {
    pending = fetch(apiBase() + "/api/v1/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    refreshing.set(token, pending);
    setTimeout(() => refreshing.delete(token), 5000).unref();
  }
  return (await pending).clone();
}
async function handler(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (!path.length || path.some((p) => !/^[a-zA-Z0-9_-]+$/.test(p)))
    return NextResponse.json(
      { error: { message: "Ruta inválida" } },
      { status: 400 },
    );
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !== request.nextUrl.origin
  )
    return NextResponse.json(
      { error: { message: "Origen no permitido" } },
      { status: 403 },
    );
  const store = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
  const clear = () => {
    store.delete("col_access");
    store.delete("col_refresh");
  };
  const save = (session: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }) => {
    store.set("col_access", session.access_token, {
      ...options,
      maxAge: session.expires_in,
    });
    store.set("col_refresh", session.refresh_token, {
      ...options,
      maxAge: 60 * 60 * 24 * 30,
    });
  };
  const target = path.join("/");
  // Express routes are case insensitive; keep every auth response on the cookie-only path.
  if (
    path[0]?.toLowerCase() === "auth" &&
    (path[0] !== "auth" || path.some((segment) => segment !== segment.toLowerCase()))
  )
    return NextResponse.json(
      { error: { message: "Ruta inválida" } },
      { status: 400 },
    );
  try {
    if (target === "auth/refresh") {
      if (request.method !== "POST")
        return NextResponse.json(
          { error: { message: "Método inválido" } },
          { status: 405 },
        );
      const token = store.get("col_refresh")?.value;
      if (!token)
        return NextResponse.json(
          { error: { message: "Inicia sesión para continuar" } },
          { status: 401 },
        );
      const response = await renew(token);
      const data = await response.json();
      if (!response.ok) {
        clear();
        return NextResponse.json(data, { status: response.status });
      }
      save(data.data.session);
      return NextResponse.json({ data: { ok: true } });
    }
    if (
      [
        "auth/login",
        "auth/logout",
        "auth/password-recovery",
        "auth/password-recovery/complete",
      ].includes(target) &&
      request.method !== "POST"
    )
      return NextResponse.json(
        { error: { message: "Método inválido" } },
        { status: 405 },
      );
    let body = request.method === "GET" ? undefined : await request.text();
    if (body && Buffer.byteLength(body) > 131072)
      return NextResponse.json(
        { error: { message: "La solicitud excede el tamaño permitido" } },
        { status: 413 },
      );
    let token = store.get("col_access")?.value;
    if (target === "auth/password-recovery/complete") {
      try {
        const recovery = JSON.parse(body ?? "{}");
        if (
          typeof recovery.access_token !== "string" ||
          !recovery.access_token ||
          typeof recovery.refresh_token !== "string" ||
          !recovery.refresh_token ||
          typeof recovery.password !== "string"
        )
          throw new Error("invalid");
        token = undefined;
        body = JSON.stringify({
          access_token: recovery.access_token,
          refresh_token: recovery.refresh_token,
          password: recovery.password,
        });
      } catch {
        return NextResponse.json(
          { error: { message: "Enlace de recuperación inválido" } },
          { status: 400 },
        );
      }
    }
    const send = () =>
      fetch(apiBase() + "/api/v1/" + target + request.nextUrl.search, {
        method: request.method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body || undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
    if (!token && target !== "auth/login" && store.has("col_refresh")) {
      const refresh = await renew(store.get("col_refresh")!.value);
      if (refresh.ok) {
        const data = await refresh.json();
        save(data.data.session);
        token = data.data.session.access_token;
      }
    }
    let response = await send();
    if (
      response.status === 401 &&
      !target.startsWith("auth/") &&
      store.has("col_refresh")
    ) {
      const refresh = await renew(store.get("col_refresh")!.value);
      if (refresh.ok) {
        const data = await refresh.json();
        save(data.data.session);
        token = data.data.session.access_token;
        response = await send();
      } else clear();
    }
    if (target === "auth/logout") {
      clear();
      if (!response.ok && response.status !== 401)
        return NextResponse.json(
          {
            error: {
              message:
                "La sesión local se cerró; no se pudo confirmar el cierre global",
            },
          },
          { status: response.status },
        );
      return new NextResponse(null, { status: 204 });
    }
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    const data = await response.json();
    if (target === "auth/login" && response.ok) {
      save(data.data.session);
      return NextResponse.json({ data: { user: data.data.user } });
    }
    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    if (target === "auth/logout") {
      clear();
      return new NextResponse(null, { status: 204 });
    }
    return NextResponse.json(
      {
        error: {
          message: "No se pudo conectar con el servicio. Intenta nuevamente.",
        },
      },
      { status: 502 },
    );
  }
}
export {
  handler as GET,
  handler as POST,
  handler as PUT,
  handler as PATCH,
  handler as DELETE,
};
