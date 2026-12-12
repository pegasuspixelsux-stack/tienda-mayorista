"use client";

/** Seguimiento sin cuenta: por número, y la lista de pedidos de este dispositivo. */
import { useState, type FormEvent } from "react";
import { DEMO_KEYS, NO_ORDERS, NO_STATUS, withStatus } from "@/lib/demo-db";
import { isFirebaseConfigured } from "@/lib/firebase";
import { MY_ORDERS_KEY, NO_SAVED_ORDERS } from "@/lib/my-orders";
import { normalizeOrderNumber } from "@/lib/order-number";
import { formatMoney } from "@/lib/pricing";
import { useStored } from "@/lib/storage";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/types";
import { useStore } from "./StoreProvider";

export function OrderTracking() {
  const { settings } = useStore();
  const [saved] = useStored(MY_ORDERS_KEY, NO_SAVED_ORDERS);
  const [demoOrders] = useStored(DEMO_KEYS.orders, NO_ORDERS);
  const [demoStatus] = useStored(DEMO_KEYS.orderStatus, NO_STATUS);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" });
  const describe = (number: string, status: OrderStatus, createdAt: number) =>
    `${number} · ${ORDER_STATUS_LABELS[status]} · ${date.format(createdAt)}`;

  async function check(text: string) {
    const number = normalizeOrderNumber(text);
    if (!number) return setResult("Escribe el número como aparece en tu comprobante.");
    if (!isFirebaseConfigured) {
      const order = withStatus(demoOrders, demoStatus).find((o) => o.number === number);
      return setResult(order ? describe(number, order.status, order.createdAt) : "No encontramos ese pedido.");
    }
    setBusy(true);
    const response = await fetch(`/api/orders/track?number=${encodeURIComponent(number)}`).catch(() => null);
    const data = await response?.json().catch(() => null);
    setResult(response?.ok && data ? describe(data.number, data.status, data.createdAt) : (data?.error ?? "No se pudo consultar."));
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">Seguir mi pedido</h1>
      <form className="flex gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void check(String(new FormData(e.currentTarget).get("number")));
      }}>
        <input name="number" required aria-label="Número de orden" placeholder="ORD-2026-0001" className="field min-w-0 flex-1 uppercase" />
        <button type="submit" className="btn-primary" disabled={busy}>Consultar</button>
      </form>
      {result && <p role="status" className="rounded-card bg-surface p-4 text-sm font-medium">{result}</p>}

      {saved.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Pedidos en este dispositivo</h2>
          <ul className="mt-2 space-y-2">
            {saved.map((order) => (
              <li key={order.number} className="rounded-card border border-hairline px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold tabular-nums">{order.number}</span>
                  <span className="tabular-nums">{formatMoney(order.totals.total, settings)}</span>
                </div>
                <p className="text-xs text-muted">{order.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}</p>
                <button type="button" className="min-h-11 font-medium text-accent" onClick={() => void check(order.number)}>Ver estado</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
