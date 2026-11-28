"use client";
import { useCallback, useEffect, useState } from "react";
import type { Envelope } from "./types";
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<Envelope<T>> {
  const response = await fetch("/api/gateway/" + path, {
    method: options.method ?? "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
    signal: options.signal,
  });
  if (response.status === 204) return { data: null as T };
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("auth/"))
      window.location.assign("/login");
    throw new Error(
      result.error?.message ?? "No se pudo completar la operación",
    );
  }
  return result;
}
export function useApi<T>(path: string | null, keepPrevious = false) {
  const [data, setData] = useState<Envelope<T> | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setLoading(true);
    if (!keepPrevious) setData(null);
    setError("");

    api<T>(path, { signal: controller.signal })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setData(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, version, keepPrevious]);
  return { data, error, loading, reload };
}
