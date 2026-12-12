"use client";

import Link from "next/link";
import { useState } from "react";
import { ChatIcon, CheckIcon } from "@/components/Icons";
import { canMoveTo, filterOrders, ORDER_STATUSES, whatsappUrl, type OrderFilters } from "@/lib/orders-admin";
import { formatMoney } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, PAYMENT_LABELS, type Order, type OrderStatus } from "@/types";
import { useAdmin } from "./AdminProvider";

export const STATUS_STYLES: Record<OrderStatus, string> = {
  pending_payment: "bg-warning/10 text-warning",
  paid: "bg-accent/10 text-accent",
  delivering: "bg-success/10 text-success",
  cancelled: "bg-danger/10 text-danger",
};

export function OrdersList() {
  const { orders, settings, setOrderStatus } = useAdmin();
  const [filters, setFilters] = useState<OrderFilters>({});
  const [error, setError] = useState("");
  const set = (patch: OrderFilters) => setFilters({ ...filters, ...patch });
  const visible = filterOrders(orders, filters);
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium", timeStyle: "short" });
  const change = (order: Order, status: OrderStatus) =>
    setOrderStatus(order, status).then(() => setError(""), (cause: Error) => setError(`${order.number}: ${cause.message}`));

  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="text-2xl font-semibold">Pedidos</h1>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(["", ...ORDER_STATUSES] as const).map((status) => (
          <button key={status} type="button" aria-pressed={(filters.status ?? "") === status}
            className="chip aria-pressed:bg-ink aria-pressed:text-white" onClick={() => set({ status })}>
            {status ? ORDER_STATUS_LABELS[status] : "Todos"}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="search" className="field min-w-0 flex-1" aria-label="Buscar pedidos" placeholder="Número de pedido o cliente"
          value={filters.search ?? ""} onChange={(e) => set({ search: e.target.value })} />
        <select aria-label="Tipo de cliente" className="field" value={filters.customerType ?? ""}
          onChange={(e) => set({ customerType: e.target.value as OrderFilters["customerType"] })}>
          <option value="">Todos los clientes</option>
          <option value="guest">Invitado</option>
          <option value="wholesale">Mayorista</option>
        </select>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-sm text-muted tabular-nums">{visible.length} pedidos</p>
      <ul className="space-y-2">
        {visible.map((order) => {
          const whatsapp = whatsappUrl(order, settings);
          return (
            <li key={order.id} aria-label={order.number} className="rounded-card border border-hairline p-3">
              <Link href={`/admin/pedidos/${order.id}`} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{order.customerName}</span>
                  <span className="block text-xs text-muted tabular-nums">
                    {order.number} · {date.format(order.createdAt)} · {order.customerType === "wholesale" ? `Mayorista N${order.priceTier}` : "Invitado"} · {PAYMENT_LABELS[order.paymentMethod]}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatMoney(order.totals.total, settings)}</span>
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select aria-label={`Estado de ${order.number}`} value={order.status} onChange={(e) => void change(order, e.target.value as OrderStatus)}
                  className={`min-h-11 max-w-full rounded-full px-3 text-xs font-semibold ${STATUS_STYLES[order.status]}`}>
                  {ORDER_STATUSES.map((s) => <option key={s} value={s} disabled={!canMoveTo(order.status, s)}>{ORDER_STATUS_LABELS[s]}</option>)}
                </select>
                {order.status === "pending_payment" && (
                  <button type="button" className="btn-primary" onClick={() => void change(order, "paid")}>
                    <CheckIcon size={18} />Confirmar pago
                  </button>
                )}
                {whatsapp && <a className="btn-secondary" href={whatsapp} target="_blank" rel="noreferrer"><ChatIcon size={18} />WhatsApp</a>}
              </div>
            </li>
          );
        })}
        {visible.length === 0 && <li className="rounded-card border border-hairline p-6 text-center text-muted">No hay pedidos con estos filtros.</li>}
      </ul>
    </div>
  );
}
