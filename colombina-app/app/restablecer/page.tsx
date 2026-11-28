"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { Brand } from "@/components/icons";
import { Field, Notice } from "@/components/ui";

export default function ResetRequest() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function requestRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = new FormData(event.currentTarget);
      const response = await api<{ message: string }>("auth/password-recovery", {
        method: "POST",
        body: { email: data.get("email") },
      });
      setMessage(response.data.message);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <div className="login"><aside className="login-story"><Brand /><div className="login-message"><p className="eyebrow">ACCESO SEGURO</p><h1>Recupera tu acceso.</h1><p>Te enviaremos un enlace personal y seguro para definir una nueva contraseña.</p></div><p className="login-footer">Colombina del Perú · Relaciones que crecen</p><div className="orbit orbit-one" /><div className="orbit orbit-two" /></aside><main className="login-main"><div className="login-box"><span className="login-tag">PORTAL B2B</span><h2>Restablece tu contraseña</h2><p>Ingresa el correo con el que accedes al portal.</p><form onSubmit={requestRecovery}><Field label="Correo electrónico"><input name="email" type="email" autoComplete="email" placeholder="nombre@empresa.com" required /></Field><Notice message={error} /><Notice message={message} kind="success" /><button className="button" disabled={busy}>{busy ? "Enviando…" : "Enviar enlace"}</button></form><a className="login-recovery" href="/login">← Volver al inicio de sesión</a></div><small className="login-copyright">© {new Date().getFullYear()} Colombina del Perú</small></main></div>;
}
