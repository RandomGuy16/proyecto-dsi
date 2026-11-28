import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const profile = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  full_name: "Usuario de prueba",
  email: "test@example.test",
  roles: ["SALES_EXECUTIVE"],
  scopes: ["distributors:read"],
  level: 50,
};
const menus = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    code: "home",
    title: "Inicio",
    path: "/portal",
    icon: "grid",
    active: true,
    sort_order: 0,
  },
];
let authCalls = 0;
let recoveryCalls = 0;
const backend = createServer(async (req, res) => {
  const json = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (req.url === "/api/v1/auth/login" || req.url === "/api/v1/auth/refresh") {
    authCalls++;
    for await (const _ of req) {
    }
    return json(200, {
      data: {
        session: {
          access_token: "test-access",
          refresh_token: "test-refresh",
          expires_in: 3600,
        },
        user: profile,
      },
    });
  }
  if (req.url === "/api/v1/auth/password-recovery") {
    recoveryCalls++;
    for await (const _ of req) {
    }
    return json(200, { data: { message: "Correo de recuperación solicitado." } });
  }
  if (req.url === "/api/v1/auth/password-recovery/complete") {
    recoveryCalls++;
    let body = "";
    for await (const chunk of req) body += chunk;
    assert.deepEqual(JSON.parse(body), {
      access_token: "recovery-access",
      refresh_token: "recovery-refresh",
      password: "NuevaClaveSegura123!",
    });
    return json(200, { data: { message: "Contraseña actualizada correctamente." } });
  }
  if (req.headers.authorization !== "Bearer test-access")
    return json(401, { error: { message: "Sesión inválida" } });
  if (req.url === "/api/v1/admin/roles/SALES_EXECUTIVE/access")
    return json(200, { data: { ok: true } });
  if (req.url === "/api/v1/auth/me") return json(200, { data: profile });
  if (req.url === "/api/v1/navigation") return json(200, { data: menus });
  if (req.url === "/api/v1/auth/logout") {
    res.writeHead(204);
    res.end();
    return;
  }
  json(404, { error: { message: "No encontrado" } });
});
await new Promise((resolve) => backend.listen(0, "127.0.0.1", resolve));
const reservation = createServer();
await new Promise((resolve) => reservation.listen(0, "127.0.0.1", resolve));
const port = reservation.address().port;
await new Promise((resolve) => reservation.close(resolve));
const base = `http://localhost:${port}`;
const child = spawn(
  process.execPath,
  [root + "node_modules/next/dist/bin/next", "start", "--port", String(port)],
  {
    cwd: root,
    env: {
      ...process.env,
      API_URL: `http://127.0.0.1:${backend.address().port}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
child.stdout.on("data", (d) => (logs += d));
child.stderr.on("data", (d) => (logs += d));
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + "/login")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.ok(ready, "Next no inició: " + logs);
  let response = await fetch(base + "/login");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Bienvenido de nuevo/);
  response = await fetch(base + "/restablecer");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Restablece tu contraseña/);
  response = await fetch(base + "/nueva-contrasena");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Nueva contraseña/);
  response = await fetch(base + "/portal", { redirect: "manual" });
  assert.equal(response.status, 307);
  assert.match(response.headers.get("location"), /login/);
  response = await fetch(base + "/api/gateway/auth/login", {
    method: "POST",
    headers: {
      Origin: "https://otro.example",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(response.status, 403);
  assert.equal(authCalls, 0);
  response = await fetch(base + "/api/gateway/auth/password-recovery", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "test@example.test" }),
  });
  assert.equal(response.status, 200);
  response = await fetch(
    base + "/api/gateway/auth/password-recovery/complete",
    {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: "recovery-access",
        refresh_token: "recovery-refresh",
        password: "NuevaClaveSegura123!",
      }),
    },
  );
  assert.equal(response.status, 200);
  assert.equal(recoveryCalls, 2);
  response = await fetch(base + "/api/gateway/auth/login", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(response.status, 200);
  const login = await response.json();
  assert.equal(login.data.user.id, profile.id);
  assert.equal(login.data.session, undefined);
  const setCookies = response.headers.getSetCookie();
  assert.equal(setCookies.length, 2);
  assert.ok(
    setCookies.every((c) => /HttpOnly/i.test(c) && /SameSite=lax/i.test(c)),
  );
  const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  response = await fetch(
    base + "/api/gateway/admin/roles/SALES_EXECUTIVE/access",
    {
      method: "PUT",
      headers: {
        Cookie: cookie,
        Origin: base,
        "Content-Type": "application/json",
      },
      body: "{}",
    },
  );
  assert.equal(
    response.status,
    200,
    "El gateway debe aceptar códigos de rol con guion bajo",
  );
  response = await fetch(base + "/api/gateway/Auth/Login", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(
    response.status,
    400,
    "Los alias de autenticación no deben revelar tokens",
  );

  response = await fetch(base + "/portal", { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Usuario de prueba/);
  response = await fetch(base + "/portal/accesos", {
    headers: { Cookie: cookie },
  });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Acceso no disponible/);
  response = await fetch(base + "/api/gateway/navigation", {
    headers: { Cookie: cookie, Authorization: "Bearer ignored-browser-token" },
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, menus);
  response = await fetch(base + "/api/gateway/auth/refresh", {
    method: "POST",
    headers: { Cookie: cookie, Origin: base },
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.ok, true);
  response = await fetch(base + "/api/gateway/auth/logout", {
    method: "POST",
    headers: { Cookie: cookie, Origin: base },
  });
  assert.equal(response.status, 204);
  assert.ok(
    response.headers
      .getSetCookie()
      .every((c) => c.includes("Expires=Thu, 01 Jan 1970")),
  );
  console.log(
    "Prueba web aprobada: login, recuperación, cookies HTTP-only, CSRF, navegación, protección de páginas, renovación y cierre de sesión.",
  );
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => child.once("exit", resolve));
  await new Promise((resolve) => backend.close(resolve));
}
