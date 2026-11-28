import { portalSession } from "@/lib/session";
import { Portal } from "@/components/portal";
import { Notice } from "@/components/ui";
export default async function Page({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section = [] } = await params;
  const path = "/portal" + (section.length ? "/" + section.join("/") : "");
  const session = await portalSession(path);
  if ("error" in session)
    return (
      <main className="session-state">
        <Notice message={session.error ?? "No se pudo cargar la sesión"} />
        <a href="/login" className="button">
          Volver a iniciar sesión
        </a>
      </main>
    );
  const menu = session.menus.find((m) => m.path === path);
  return (
    <Portal
      profile={session.profile}
      menus={session.menus}
      selected={menu ?? null}
    />
  );
}
