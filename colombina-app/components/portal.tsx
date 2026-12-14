"use client";
import Link from "next/link";
import { useState } from "react";
import type { Menu, Profile } from "@/lib/types";
import { roleLabels, can } from "@/lib/types";
import { api } from "@/lib/api";
import { Brand, Icon } from "./icons";
import { Heading, Notice } from "./ui";
import { Dashboard } from "./screens/dashboard";
import { Distributors } from "./screens/distributors";
import { CatalogScreen } from "./screens/catalog";
import { Orders } from "./screens/orders";
import { Access } from "./screens/access";
import { Users, Resources, Audit } from "./screens/admin";
import { Dispatch } from "./screens/dispatch";
import { Account } from "./screens/account";
import { Collections } from "./screens/collections";
export function Portal({
  profile,
  menus,
  selected,
}: {
  profile: Profile;
  menus: Menu[];
  selected: Menu | null;
}) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState("");
  async function logout() {
    try {
      await api("auth/logout", { method: "POST" });
      window.location.assign("/login");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function screen() {
    if (!selected)
      return (
        <>
          <Heading
            title="Acceso no disponible"
            description="Esta página no está habilitada para tu cuenta."
          />
          <Notice message="Si necesitas este acceso, solicítalo al administrador." />
        </>
      );
    switch (selected.code) {
      case "home":
        return <Dashboard profile={profile} menus={menus} />;
      case "distributors":
        return <Distributors profile={profile} />;
      case "catalog":
      case "new-order":
        return (
          <CatalogScreen
            create={selected.code === "new-order"}
            canCreate={
              can(profile, "orders:create") &&
              menus.some((m) => m.code === "new-order")
            }
          />
        );
      case "my-orders":
      case "orders":
      case "credit":
      case "formalize":
        return <Orders profile={profile} mode={selected.code} />;
      case "access":
        return <Access />;
      case "users":
        return <Users profile={profile} />;
      case "products":
      case "catalogs":
      case "zones":
        return <Resources resource={selected.code} />;
      case "audit":
        return <Audit />;
      case "dispatch":
        return <Dispatch profile={profile} />;
      case "account":
        return <Account />;
      case "collections":
        return <Collections profile={profile} />;
      default:
        return <Notice message="Esta página aún no está disponible." />;
    }
  }
  return (
    <div className="portal">
      <a href="#main" className="skip-link">
        Ir al contenido
      </a>
      {open && (
        <button
          className="nav-scrim"
          onClick={() => setOpen(false)}
          aria-label="Cerrar navegación"
        />
      )}
      <aside className={"sidebar " + (open ? "open" : "")}>
        <Link href="/portal" prefetch={false} className="brand-link">
          <Brand />
        </Link>
        <p className="nav-label">ESPACIO COMERCIAL</p>
        <nav aria-label="Navegación principal">
          {menus.map((m) => (
            <Link
              key={m.id}
              href={m.path}
              prefetch={false}
              className={selected?.id === m.id ? "nav-item active" : "nav-item"}
              aria-current={selected?.id === m.id ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon name={m.icon} />
              <span>{m.title}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="sidebar-seal">
            <Icon name="shield" size={17} />
            Colombina del Perú
          </span>
          <small>Construimos relaciones que crecen.</small>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setOpen(!open)}
              aria-label="Abrir navegación"
              aria-expanded={open}
            >
              <Icon name="menu" />
            </button>
            <span>Portal comercial</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{selected?.title ?? "Acceso"}</strong>
          </div>
          <div className="topbar-user">
            <div>
              <strong>{profile.full_name}</strong>
              <small>
                {profile.roles.map((r) => roleLabels[r] ?? r).join(" · ")}
              </small>
            </div>
            <span className="avatar">
              {profile.full_name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </span>
            <button
              className="icon-button"
              onClick={logout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <Icon name="logout" />
            </button>
          </div>
        </header>
        <main id="main" className="content" key={selected?.code}>
          <Notice message={error} />
          {screen()}
        </main>
        <footer className="portal-footer">
          <span>Colombina · Portal B2B</span>
          <span>Colombina del Perú S.A.C.</span>
        </footer>
      </div>
    </div>
  );
}
