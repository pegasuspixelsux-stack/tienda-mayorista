import { ORDER_STATUS_LABELS } from "../types";
import type { CustomerType, Order, OrderStatus, StoreSettings } from "../types";
import { formatMoney } from "./pricing";

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

/** +1 devuelve stock (al cancelar), -1 lo descuenta (al reactivar), 0 no cambia. */
export function stockEffect(from: OrderStatus, to: OrderStatus): -1 | 0 | 1 {
  if (from === to) return 0;
  if (to === "cancelled") return 1;
  return from === "cancelled" ? -1 : 0;
}

export interface OrderFilters {
  status?: OrderStatus | "";
  /** Número de pedido o nombre del cliente. */
  search?: string;
  customerType?: CustomerType | "";
  /** yyyy-mm-dd en hora local, ambos inclusive. */
  from?: string;
  to?: string;
}

export function filterOrders(orders: readonly Order[], filters: OrderFilters): Order[] {
  const start = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : -Infinity;
  const end = filters.to ? new Date(`${filters.to}T23:59:59.999`).getTime() : Infinity;
  const search = filters.search?.trim().toLowerCase();
  return orders.filter(
    (o) =>
      (!search || `${o.number} ${o.customerName}`.toLowerCase().includes(search)) &&
      (!filters.status || o.status === filters.status) &&
      (!filters.customerType || o.customerType === filters.customerType) &&
      o.createdAt >= start &&
      o.createdAt <= end,
  );
}

export function whatsappUrl(order: Order, settings: StoreSettings): string | null {
  const phone = order.customerPhone?.replace(/\D/g, "");
  if (!phone) return null;
  const values: Record<string, string> = {
    cliente: order.customerName,
    pedido: order.number,
    total: formatMoney(order.totals.total, settings),
    estado: ORDER_STATUS_LABELS[order.status],
  };
  const message = settings.whatsappTemplate.replace(
    /\{(cliente|pedido|total|estado)\}/g,
    (_, key: string) => values[key],
  );
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
