/**
 * Historial de pedidos de demostración, relativo a la fecha indicada.
 * Determinista: la misma fecha produce siempre los mismos pedidos.
 */

import { quoteOrder } from "../lib/pricing";
import type { EpochMs, Order, OrderCost, OrderStatus, PaymentMethod, UserProfile } from "../types";
import {
  seedCategories,
  seedProductCosts,
  seedProducts,
  seedSettings,
  seedUsers,
} from "./catalog";

const DAY = 86_400_000;

/** Productos sin ventas, para probar la alerta de baja rotación. */
const SLOW_MOVERS = new Set(["lim-004", "sna-004"]);

/**
 * Cada cliente pide cada `every` días; su último pedido fue hace `last` días.
 * may-norte es habitual y lleva más de 15 días sin ordenar (alerta).
 */
const PATTERNS = [
  { userId: "cliente-ana", every: 19, last: 3, lines: 3, quantity: 1 },
  { userId: "cliente-luis", every: 27, last: 9, lines: 2, quantity: 1 },
  { userId: "may-esquina", every: 7, last: 0, lines: 5, quantity: 6 },
  { userId: "may-sol", every: 9, last: 1, lines: 6, quantity: 8 },
  { userId: "may-norte", every: 8, last: 23, lines: 7, quantity: 10 },
  { userId: "may-puerto", every: 11, last: 5, lines: 8, quantity: 15 },
];

/** Generador pseudoaleatorio con semilla (mulberry32). */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function statusForAge(days: number): OrderStatus {
  if (days === 0) return "pending";
  if (days === 1) return "preparing";
  if (days === 3) return "en_route";
  return "delivered";
}

export function buildSeedOrders(now: EpochMs): {
  orders: Order[];
  orderCosts: OrderCost[];
  users: UserProfile[];
} {
  const next = random(2026);
  const sellable = seedProducts.filter((p) => !SLOW_MOVERS.has(p.id));
  // El historial no depende del stock actual.
  const historical = sellable.map((p) => ({ ...p, stock: Number.MAX_SAFE_INTEGER }));
  const costOf = new Map(seedProductCosts.map((c) => [c.productId, c.cost]));
  const drafts: Omit<Order, "id" | "number">[] = [];

  for (const pattern of PATTERNS) {
    const customer = seedUsers.find((u) => u.id === pattern.userId)!;
    const customerType = customer.role === "wholesale" ? "wholesale" : "retail";

    for (let age = pattern.last; age <= 60; age += pattern.every) {
      const pool = [...sellable];
      const items = Array.from({ length: pattern.lines }, () => {
        const [product] = pool.splice(Math.floor(next() * pool.length), 1);
        return { productId: product.id, quantity: 1 + Math.floor(next() * pattern.quantity) };
      });
      const quote = () =>
        quoteOrder({
          items,
          products: historical,
          customer,
          categories: seedCategories,
          settings: seedSettings,
        });

      let result = quote();
      while (result.issues.some((i) => i.code === "below_wholesale_minimum")) {
        for (const item of items) item.quantity += 1;
        result = quote();
      }

      const createdAt = now - age * DAY;
      const paymentMethod: PaymentMethod = next() < 0.5 ? "transfer" : "cash_on_delivery";
      drafts.push({
        customerId: customer.id,
        customerName: customer.businessName ?? customer.displayName,
        customerPhone: customer.phone,
        customerType,
        priceTier: result.tier,
        status: statusForAge(age),
        lines: result.lines,
        totals: result.totals,
        paymentMethod,
        deliveryAddress: customer.address ?? "",
        notes: "",
        createdAt,
        updatedAt: createdAt,
      });
    }
  }

  drafts.sort((a, b) => a.createdAt - b.createdAt);

  const orders: Order[] = drafts.map((draft, index) => ({
    ...draft,
    id: `seed-order-${index + 1}`,
    number: `P-${1001 + index}`,
  }));

  const orderCosts: OrderCost[] = orders.map((order) => {
    const unitCosts = Object.fromEntries(
      order.lines.map((l) => [l.productId, costOf.get(l.productId) ?? 0]),
    );
    return {
      orderId: order.id,
      unitCosts,
      totalCost: order.lines.reduce((sum, l) => sum + unitCosts[l.productId] * l.quantity, 0),
    };
  });

  const users = seedUsers.map((user) => {
    const last = orders.findLast((o) => o.customerId === user.id);
    return last ? { ...user, lastOrderAt: last.createdAt } : user;
  });

  return { orders, orderCosts, users };
}
