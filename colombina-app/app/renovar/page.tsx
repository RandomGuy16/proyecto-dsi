"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Loading, Notice } from "@/components/ui";
function Renew() {
  const params = useSearchParams();
  const [error, setError] = useState("");
  useEffect(() => {
    api("auth/refresh", { method: "POST" })
      .then(() => {
        const next = params.get("next") ?? "/portal";
        window.location.replace(
          next === "/portal" || next.startsWith("/portal/") ? next : "/portal",
        );
      })
      .catch(() => setError("Tu sesión ha vencido. Inicia sesión nuevamente."));
  }, [params]);
  return (
    <main className="session-state">
      {error ? (
        <>
          <Notice message={error} />
          <a className="button" href="/login">
            Ir a iniciar sesión
          </a>
        </>
      ) : (
        <Loading />
      )}
    </main>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Renew />
    </Suspense>
  );
}
