"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRightIcon } from "@/components/Icons";
import { filterOrders, ORDER_STATUSES, type OrderFilters } from "@/lib/orders-admin";
import { formatMoney } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/types";
import { useAdmin } from "./AdminProvider";
import { SeedInventory } from "./SeedInventory";

export const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-warning/10 text-warning",
  preparing: "bg-accent/10 text-accent",
  en_route: "bg-accent/10 text-accent",
  delivered: "bg-success/10 text-success",
  cancelled: "bg-danger/10 text-danger",
};

export function OrdersList() {
  const { orders, settings } = useAdmin();
  const [filters, setFilters] = useState<OrderFilters>({});
  const set = (patch: OrderFilters) => setFilters({ ...filters, ...patch });
  const visible = filterOrders(orders, filters);
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Pedidos</h1>
      <SeedInventory />
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(["", ...ORDER_STATUSES] as const).map((status) => (
          <button key={status} type="button" aria-pressed={(filters.status ?? "") === status}
            className="chip aria-pressed:bg-ink aria-pressed:text-white" onClick={() => set({ status })}>
            {status ? ORDER_STATUS_LABELS[status] : "Todos"}
          </button>
        ))}
      </div>
      <input type="search" className="field w-full" aria-label="Buscar pedidos" placeholder="Número de pedido o cliente"
        value={filters.search ?? ""} onChange={(e) => set({ search: e.target.value })} />
      <div className="flex flex-wrap gap-2">
        <select aria-label="Tipo de cliente" className="field" value={filters.customerType ?? ""}
          onChange={(e) => set({ customerType: e.target.value as OrderFilters["customerType"] })}>
          <option value="">Todos los clientes</option>
          <option value="guest">Invitado</option>
          <option value="wholesale">Mayorista</option>
        </select>
        <label className="flex items-center gap-1 text-sm">Desde
          <input type="date" className="field" value={filters.from ?? ""} onChange={(e) => set({ from: e.target.value })} />
        </label>
        <label className="flex items-center gap-1 text-sm">Hasta
          <input type="date" className="field" value={filters.to ?? ""} onChange={(e) => set({ to: e.target.value })} />
        </label>
      </div>
      <p className="text-sm text-muted tabular-nums">{visible.length} pedidos</p>
      <ul className="overflow-hidden rounded-card border border-hairline">
        {visible.map((order) => (
          <li key={order.id} className="border-b border-hairline last:border-0">
            <Link href={`/admin/pedidos/${order.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{order.customerName}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {order.number} · {date.format(order.createdAt)} · {order.customerType === "wholesale" ? `Mayorista N${order.priceTier}` : order.customerType === "guest" ? "Invitado" : "Minorista"}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-semibold tabular-nums">{formatMoney(order.totals.total, settings)}</span>
                <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${STATUS_STYLES[order.status]}`}>{ORDER_STATUS_LABELS[order.status]}</span>
              </span>
              <ChevronRightIcon size={18} className="text-muted" />
            </Link>
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-muted">No hay pedidos con estos filtros.</li>}
      </ul>
    </div>
  );
}
