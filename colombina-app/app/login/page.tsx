"use client";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Brand, Icon } from "@/components/icons";
import { Field, Notice } from "@/components/ui";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      await api("auth/login", {
        method: "POST",
        body: { email: data.get("email"), password: data.get("password") },
      });
      window.location.assign("/portal");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <aside className="login-story">
        <Brand />
        <div className="login-message">
          <p className="eyebrow">CONECTAMOS OPORTUNIDADES</p>
          <h1>
            Todo tu negocio.
            <br />
            Más cerca.
          </h1>
          <p>
            Una sola plataforma para acompañar cada pedido, cada acuerdo y cada
            nueva oportunidad.
          </p>
          <div className="story-line" />
          <div className="story-features">
            <span>
              <Icon name="store" />
              Tu catálogo
            </span>
            <span>
              <Icon name="bag" />
              Tus pedidos
            </span>
            <span>
              <Icon name="shield" />
              Tu confianza
            </span>
          </div>
        </div>
        <p className="login-footer">
          Colombina del Perú · Relaciones que crecen
        </p>
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
      </aside>
      <main className="login-main">
        <div className="login-box">
          <span className="login-tag">PORTAL B2B</span>
          <h2>Bienvenido de nuevo</h2>
          <p>Ingresa con tu cuenta para continuar.</p>
          <form onSubmit={login}>
            <Field label="Correo electrónico">
              <input
                name="email"
                type="email"
                autoComplete="username"
                placeholder="nombre@empresa.com"
                required
              />
            </Field>
            <Field label="Contraseña">
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                required
              />
            </Field>
            <Notice message={error} />
            <button className="button" disabled={busy}>
              {busy ? "Ingresando…" : "Ingresar al portal"}
            </button>
          </form>
          <a className="login-recovery" href="/restablecer">
            ¿Olvidaste tu contraseña?
          </a>
          <div className="login-help">
            <Icon name="shield" size={18} />
            <p>
              Tu acceso es personal. Si necesitas una cuenta, contacta al
              administrador.
            </p>
          </div>
        </div>
        <small className="login-copyright">
          © {new Date().getFullYear()} Colombina del Perú
        </small>
      </main>
    </div>
  );
}
