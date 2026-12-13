"use client";

/** Detalle del pedido, con hoja de preparación imprimible. */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ChatIcon, CheckIcon, ChevronLeftIcon, PrinterIcon } from "@/components/Icons";
import { taxRow } from "@/lib/order-number";
import { canMoveTo, ORDER_STATUSES, whatsappUrl } from "@/lib/orders-admin";
import { formatMoney } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, PAYMENT_LABELS, type OrderStatus } from "@/types";
import { useAdmin } from "./AdminProvider";

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { orders, settings, setOrderStatus } = useAdmin();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const order = orders.find((o) => o.id === id);
  if (!order) return <p className="text-muted">El pedido no existe.</p>;
  const money = (amount: number) => formatMoney(amount, settings);
  const whatsapp = whatsappUrl(order, settings);

  async function change(status: OrderStatus) {
    setSaving(true);
    setError("");
    try {
      await setOrderStatus(order!, status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cambiar el estado.");
    } finally {
      setSaving(false);
    }
  }

  const totals: [string, number][] = [
    ["Precio de lista", order.totals.listSubtotal],
    ["Ahorro por nivel", -order.totals.savings],
    ["Envío", order.totals.shipping],
    ...[taxRow(order.totals)].filter((row) => row !== null),
    ["Total", order.totals.total],
  ];

  return (
    <article className="max-w-3xl space-y-4">
      <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent print:hidden">
        <ChevronLeftIcon size={16} />Pedidos
      </Link>
      <header>
        <p className="hidden text-sm print:block">
          {[settings.businessName, settings.address, settings.phone].filter(Boolean).join(" · ")}
        </p>
        <h1 className="text-2xl font-semibold tabular-nums">Pedido {order.number}</h1>
        <p className="text-sm">{order.customerName}{order.customerPhone && ` · ${order.customerPhone}`}</p>
        <p className="text-sm text-muted">
          {new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium", timeStyle: "short" }).format(order.createdAt)} · {order.deliveryAddress} · {PAYMENT_LABELS[order.paymentMethod]}
        </p>
        {order.notes && <p className="text-sm font-medium">Notas: {order.notes}</p>}
      </header>

      <div className="flex flex-wrap gap-2 print:hidden">
        {order.status === "pending_payment" && (
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void change("paid")}>
            <CheckIcon size={18} />Marcar como Pago Confirmado
          </button>
        )}
        {whatsapp && <a className="btn-secondary" href={whatsapp} target="_blank" rel="noreferrer"><ChatIcon size={18} />WhatsApp</a>}
        <button type="button" className="btn-secondary" onClick={() => window.print()}><PrinterIcon size={18} />Imprimir</button>
      </div>
      <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Estado del pedido">
        {ORDER_STATUSES.map((status) => (
          <button key={status} type="button" aria-pressed={order.status === status} disabled={saving || !canMoveTo(order.status, status)}
            className="chip aria-pressed:bg-ink aria-pressed:text-white disabled:opacity-40" onClick={() => void change(status)}>
            {ORDER_STATUS_LABELS[status]}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <section className="rounded-card bg-surface p-4">
        <h2 className="text-lg font-semibold">Productos · Nivel {order.priceTier}</h2>
        {order.taxId && <p className="text-sm font-semibold">Sin impuesto · RUT {order.taxId}</p>}
        <ul className="mt-2 text-sm tabular-nums">
          {order.lines.map((l) => (
            <li key={l.productId} className="flex break-inside-avoid justify-between gap-3 border-b border-hairline py-1.5">
              <span><strong>{l.quantity} ×</strong> {l.name} <span className="text-muted">({l.unit}, {money(l.unitPrice)} c/u)</span></span>
              <span>{money(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 text-sm tabular-nums">
          {totals.map(([label, value]) => (
            <div key={label} className={`flex justify-between ${label === "Total" ? "text-base font-semibold" : ""}`}>
              <dt>{label}</dt><dd>{money(value)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </article>
  );
}
