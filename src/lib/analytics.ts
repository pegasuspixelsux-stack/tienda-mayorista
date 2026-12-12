/** Indicadores y alertas del panel: reglas deterministas sobre pedidos y catálogo. */
import { PRICE_TIERS } from "../types";
import type { Cents, AccountRole, EpochMs, Order, PriceTier, Product, UserProfile } from "../types";

const DAY = 86_400_000;

/** Historial que necesitan las alertas. */
export const ANALYTICS_DAYS = 90;
export const INACTIVE_AFTER_DAYS = 15;
export const HABITUAL_MIN_ORDERS = 3;
export const SLOW_WINDOW_DAYS = 30;
const VELOCITY_DAYS = 28;
/** Se avisa cuando el stock dura menos que esto... */
export const COVER_ALERT_DAYS = 14;
/** ...y se sugiere comprar hasta cubrir estas semanas. */
export const TARGET_WEEKS = 4;

export type Period = "today" | "7d" | "30d" | "month";

export function periodStart(period: Period, now: EpochMs): EpochMs {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (period === "7d") date.setDate(date.getDate() - 6);
  if (period === "30d") date.setDate(date.getDate() - 29);
  if (period === "month") date.setDate(1);
  return date.getTime();
}

const valid = (orders: readonly Order[], since = -Infinity) =>
  orders.filter((o) => o.status !== "cancelled" && o.createdAt >= since);

export interface ProductSales {
  productId: string;
  name: string;
  units: number;
  revenue: Cents;
}

function byProduct(orders: readonly Order[]): Map<string, ProductSales> {
  const totals = new Map<string, ProductSales>();
  for (const order of orders) {
    for (const line of order.lines) {
      const row = totals.get(line.productId) ?? { productId: line.productId, name: line.name, units: 0, revenue: 0 };
      row.units += line.quantity;
      row.revenue += line.lineTotal;
      totals.set(line.productId, row);
    }
  }
  return totals;
}

/**
 * Las ventas excluyen envío y pedidos cancelados. El margen usa el costo
 * guardado con el pedido y, si falta, el actual; sin costo no se estima.
 */
export function salesSummary(
  orders: readonly Order[],
  orderCosts: Record<string, Record<string, Cents>>,
  currentCosts: Record<string, Cents>,
) {
  const counted = valid(orders);
  const bySegment: Record<AccountRole, Cents> = { wholesale: 0, retail: 0 };
  const byTier = Object.fromEntries(PRICE_TIERS.map((t) => [t, 0])) as Record<PriceTier, Cents>;
  let sales = 0;
  let costed = 0;
  let margin = 0;
  let units = 0;
  let savings = 0;

  for (const order of counted) {
    sales += order.totals.subtotal;
    savings += order.totals.savings ?? 0;
    units += order.lines.reduce((sum, l) => sum + l.quantity, 0);
    bySegment[order.customerType === "wholesale" ? "wholesale" : "retail"] += order.totals.subtotal;
    byTier[order.priceTier] += order.totals.subtotal;
    for (const line of order.lines) {
      const cost = orderCosts[order.id]?.[line.productId] || currentCosts[line.productId];
      if (!cost) continue;
      costed += line.lineTotal;
      margin += line.lineTotal - cost * line.quantity;
    }
  }

  return {
    sales,
    units,
    savings,
    orders: counted.length,
    averageTicket: counted.length ? Math.round(sales / counted.length) : 0,
    margin,
    marginPercent: costed ? Math.round((margin / costed) * 1000) / 10 : null,
    uncostedSales: sales - costed,
    bySegment,
    byTier,
    products: [...byProduct(counted).values()],
  };
}

export function slowMovers(products: readonly Product[], orders: readonly Order[], now: EpochMs) {
  const since = now - SLOW_WINDOW_DAYS * DAY;
  const sold = byProduct(valid(orders, since));
  return products
    .filter((p) => p.active && p.stock > 0 && p.createdAt <= since)
    .map((product) => ({ product, units: sold.get(product.id)?.units ?? 0 }))
    .sort((a, b) => a.units - b.units || b.product.stock - a.product.stock);
}

export function lowStock(products: readonly Product[]): Product[] {
  return products
    .filter((p) => p.active && p.stock <= p.minStock)
    .sort((a, b) => a.stock - b.stock || b.minStock - a.minStock);
}

/** Mayoristas con varios pedidos recientes que llevan demasiados días sin pedir. */
export function inactiveWholesale(users: readonly UserProfile[], orders: readonly Order[], now: EpochMs) {
  const recent = valid(orders, now - ANALYTICS_DAYS * DAY);
  return users
    .filter((u) => u.role === "wholesale" && u.status === "active")
    .map((user) => {
      const own = recent.filter((o) => o.customerId === user.id);
      const last = Math.max(...own.map((o) => o.createdAt));
      return { user, orders: own.length, days: Math.floor((now - last) / DAY) };
    })
    .filter((r) => r.orders >= HABITUAL_MIN_ORDERS && r.days > INACTIVE_AFTER_DAYS)
    .sort((a, b) => b.days - a.days);
}

export function replenishment(products: readonly Product[], orders: readonly Order[], now: EpochMs) {
  const sold = byProduct(valid(orders, now - VELOCITY_DAYS * DAY));
  return products
    .filter((p) => p.active && sold.has(p.id))
    .map((product) => {
      // Un producto nuevo se promedia sobre los días que lleva a la venta.
      const days = Math.min(VELOCITY_DAYS, Math.max(7, (now - product.createdAt) / DAY));
      const weekly = (sold.get(product.id)!.units / days) * 7;
      return {
        product,
        weekly: Math.round(weekly * 10) / 10,
        daysLeft: Math.floor((product.stock / weekly) * 7),
        suggested: Math.max(0, Math.ceil(weekly * TARGET_WEEKS) - product.stock),
      };
    })
    .filter((r) => r.daysLeft < COVER_ALERT_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export type Grouping = "day" | "week" | "month";
const BUCKETS: Record<Grouping, number> = { day: 14, week: 8, month: 6 };
/** Días de historial que necesita la evolución mensual. */
export const EVOLUTION_DAYS = 186;

/** Ventas (sin envío ni cancelados) de los últimos días, semanas o meses. */
export function timeSeries(orders: readonly Order[], grouping: Grouping, now: EpochMs) {
  const starts = Array.from({ length: BUCKETS[grouping] }, (_, i) => {
    const back = BUCKETS[grouping] - 1 - i;
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    if (grouping === "month") date.setMonth(date.getMonth() - back, 1);
    else date.setDate(date.getDate() - back * (grouping === "week" ? 7 : 1) - (grouping === "week" ? 6 : 0));
    return date.getTime();
  });
  const counted = valid(orders);
  return starts.map((start, i) => {
    const end = starts[i + 1] ?? Infinity;
    return {
      start,
      value: counted.reduce(
        (sum, o) => (o.createdAt >= start && o.createdAt < end ? sum + o.totals.subtotal : sum),
        0,
      ),
    };
  });
}
