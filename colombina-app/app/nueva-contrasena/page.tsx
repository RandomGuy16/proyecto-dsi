"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Brand } from "@/components/icons";
import { Field, Notice } from "@/components/ui";

type RecoverySession = { access_token: string; refresh_token: string };
function readRecoverySession(): RecoverySession | null {
  const values = new URLSearchParams(window.location.hash.slice(1));
  const access_token = values.get("access_token"), refresh_token = values.get("refresh_token");
  return values.get("type") === "recovery" && access_token && refresh_token ? { access_token, refresh_token } : null;
}
export default function NewPassword() {
  const [session, setSession] = useState<RecoverySession | null>(null), [ready, setReady] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setSession(readRecoverySession()); setReady(true); if (window.location.hash) window.history.replaceState(null, "", "/nueva-contrasena"); }, []);
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); const password = String(data.get("password") ?? "");
    if (password !== data.get("confirmation")) { setError("Las contraseñas no coinciden."); return; }
    if (!session) return; setBusy(true); setError("");
    try { const response = await api<{ message: string }>("auth/password-recovery/complete", { method: "POST", body: { ...session, password } }); setMessage(response.data.message); setSession(null); } catch (caught) { setError((caught as Error).message); } finally { setBusy(false); }
  }
  const invalid = ready && !session && !message;
  return <div className="login"><aside className="login-story"><Brand /><div className="login-message"><p className="eyebrow">ACCESO SEGURO</p><h1>Elige una nueva contraseña.</h1><p>Usa una contraseña segura de al menos 12 caracteres.</p></div><p className="login-footer">Colombina del Perú · Relaciones que crecen</p><div className="orbit orbit-one" /><div className="orbit orbit-two" /></aside><main className="login-main"><div className="login-box"><span className="login-tag">PORTAL B2B</span><h2>Nueva contraseña</h2>{invalid ? <><p>El enlace no es válido o ya expiró.</p><a className="button" href="/restablecer">Solicitar un nuevo enlace</a></> : <><p>Confirma una contraseña para volver a ingresar.</p><form onSubmit={savePassword}><Field label="Nueva contraseña"><input name="password" type="password" minLength={12} autoComplete="new-password" required /></Field><Field label="Confirma la contraseña"><input name="confirmation" type="password" minLength={12} autoComplete="new-password" required /></Field><Notice message={error} /><Notice message={message} kind="success" /><button className="button" disabled={busy || !session}>{busy ? "Guardando…" : "Guardar contraseña"}</button></form></>}<a className="login-recovery" href="/login">← Volver al inicio de sesión</a></div><small className="login-copyright">© {new Date().getFullYear()} Colombina del Perú</small></main></div>;
}
