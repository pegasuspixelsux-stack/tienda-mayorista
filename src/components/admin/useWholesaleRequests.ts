"use client";

/** Solicitudes mayoristas pendientes, en tiempo real. */
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase";
import { useStored } from "@/lib/storage";
import { DEMO_REQUESTS_KEY, NO_REQUESTS, type WholesaleRequest } from "@/lib/wholesale-request";

type Send = (url: string, init?: RequestInit) => Promise<Response>;

export function useWholesaleRequests(isAdmin: boolean, send: Send) {
  const [demo, setDemo] = useStored(DEMO_REQUESTS_KEY, NO_REQUESTS);
  const [live, setLive] = useState(NO_REQUESTS);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !isAdmin) return;
    return onSnapshot(
      query(collection(getFirebase().db, "wholesale_requests"), where("status", "==", "pending")),
      (snap) => {
        setFailed(false);
        setLive(snap.docs.map((d) => d.data() as WholesaleRequest).sort((a, b) => a.createdAt - b.createdAt));
      },
      (error) => {
        console.error(error);
        setFailed(true);
      },
    );
  }, [isAdmin]);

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
  }

  const requests = !isAdmin ? NO_REQUESTS : isFirebaseConfigured ? live : demo.filter((r) => r.status === "pending");
  return { requests, requestsFailed: failed, resolveRequest };
}
