"use client";

/** Solicitudes mayoristas pendientes; se consultan cada minuto. */
import { useCallback, useEffect, useState } from "react";
import { isFirebaseConfigured } from "@/lib/firebase";
import { useStored } from "@/lib/storage";
import { DEMO_REQUESTS_KEY, NO_REQUESTS, type WholesaleRequest } from "@/lib/wholesale-request";

type Send = (url: string, init?: RequestInit) => Promise<Response>;

export function useWholesaleRequests(isAdmin: boolean, send: Send) {
  const [demo, setDemo] = useStored(DEMO_REQUESTS_KEY, NO_REQUESTS);
  const [live, setLive] = useState(NO_REQUESTS);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const response = await send("/api/admin/wholesale-requests").catch(() => null);
    setFailed(!response?.ok);
    if (response?.ok) setLive(((await response.json()) as { requests: WholesaleRequest[] }).requests);
  }, [send]);

  useEffect(() => {
    if (!isFirebaseConfigured || !isAdmin) return;
    const first = setTimeout(() => void load(), 0);
    const every = setInterval(() => void load(), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [isAdmin, load]);

  async function resolveRequest(phone: string, status: "approved" | "rejected") {
    if (!isFirebaseConfigured) {
      setDemo(demo.map((r) => (r.phone === phone ? { ...r, status } : r)));
      return;
    }
    const response = await send("/api/admin/wholesale-requests", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone, status }),
    });
    if (!response.ok) throw new Error("No se pudo actualizar la solicitud.");
    await load();
  }

  const requests = !isAdmin ? NO_REQUESTS : isFirebaseConfigured ? live : demo.filter((r) => r.status === "pending");
  return { requests, requestsFailed: failed, resolveRequest };
}
