"use client";

/** Pedidos desde el inicio del historial necesario y sus costos. */
import { collection, documentId, getDocs, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { buildSeedOrders } from "@/data/orders";
import { EVOLUTION_DAYS } from "@/lib/analytics";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase";
import type { Cents, Order, OrderCost } from "@/types";
import { useAdmin } from "./AdminProvider";

type Costs = Record<string, Record<string, Cents>>;

// Los identificadores y costos de la demostración no dependen de la fecha.
const DEMO_COSTS: Costs = Object.fromEntries(
  buildSeedOrders(0).orderCosts.map((c) => [c.orderId, c.unitCosts]),
);

/** `from`: inicio de un rango propio anterior al historial habitual. */
export function useAnalyticsData(from?: number) {
  const admin = useAdmin();
  const [now] = useState(() => Date.now());
  const since = Math.min(now - EVOLUTION_DAYS * 86_400_000, from ?? now);
  const [live, setLive] = useState<{ orders: Order[]; costs: Costs } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { db } = getFirebase();
    const cache: Costs = {};
    let latest = 0;
    const onError = (error: unknown) => {
      console.error(error);
      setFailed(true);
    };

    return onSnapshot(
      query(
        collection(db, "orders"),
        where("createdAt", ">=", since),
        orderBy("createdAt", "desc"),
      ),
      async (snap) => {
        const run = ++latest;
        const orders = snap.docs.map((d) => d.data() as Order);
        const missing = orders.map((o) => o.id).filter((id) => !cache[id]);
        try {
          // Firestore admite hasta 30 valores por consulta "in".
          for (let i = 0; i < missing.length; i += 30) {
            const found = await getDocs(
              query(collection(db, "orderCosts"), where(documentId(), "in", missing.slice(i, i + 30))),
            );
            for (const d of found.docs) cache[d.id] = (d.data() as OrderCost).unitCosts;
          }
          if (run === latest) setLive({ orders, costs: { ...cache } });
        } catch (error) {
          onError(error);
        }
      },
      onError,
    );
  }, [since]);

  return admin.isDemo
    ? { now, orders: admin.orders, orderCosts: DEMO_COSTS, loading: false, failed: false }
    : { now, orders: live?.orders ?? [], orderCosts: live?.costs ?? {}, loading: !live, failed };
}
