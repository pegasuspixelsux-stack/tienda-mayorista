import { describe, expect, it } from "vitest";
import { seedCategories, seedProductCosts, seedProducts, seedSettings, seedUsers } from "../src/data/catalog";
import { validateEAN13 } from "../src/lib/ean13";
import { buildSeedOrders } from "../src/data/orders";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 12, 12);
const { orders, orderCosts, users } = buildSeedOrders(NOW);

describe("datos semilla", () => {
  it("tiene ids y SKU únicos y referencias válidas", () => {
    expect(new Set(seedProducts.map((p) => p.id)).size).toBe(seedProducts.length);
    expect(new Set(seedProducts.map((p) => p.sku)).size).toBe(seedProducts.length);
    for (const p of seedProducts) {
      expect(seedCategories.map((c) => c.id)).toContain(p.categoryId);
      expect(seedProductCosts.find((c) => c.productId === p.id)!.cost).toBeLessThan(p.basePrice);
    }
  });

  it("tiene EAN-13 válidos y únicos, copiados en los pedidos", () => {
    expect(seedProducts.every((p) => validateEAN13(p.ean13))).toBe(true);
    expect(new Set(seedProducts.map((p) => p.ean13)).size).toBe(seedProducts.length);
    expect(orders.every((o) => o.lines.every((l) => validateEAN13(l.ean13)))).toBe(true);
  });

  it("cubre los escenarios de las alertas", () => {
    expect(seedProducts.some((p) => p.stock === 0)).toBe(true);
    expect(seedProducts.some((p) => p.stock > 0 && p.stock < p.minStock)).toBe(true);
    const sold = new Set(orders.flatMap((o) => o.lines.map((l) => l.productId)));
    expect(seedProducts.some((p) => !sold.has(p.id))).toBe(true);
    expect(
      users.some((u) => u.role === "wholesale" && u.status === "active" &&
        u.lastOrderAt !== undefined && NOW - u.lastOrderAt > 15 * DAY),
    ).toBe(true);
    expect(new Set(seedUsers.filter((u) => u.role === "wholesale").map((u) => u.priceTier)).size).toBeGreaterThanOrEqual(4);
  });

  it("genera pedidos coherentes, pasados y repetibles", () => {
    expect(orders.length).toBeGreaterThan(30);
    expect(orderCosts).toHaveLength(orders.length);
    for (const o of orders) {
      expect(o.createdAt).toBeLessThanOrEqual(NOW);
      expect(o.totals.total).toBe(o.totals.subtotal + o.totals.shipping);
      expect(o.totals.subtotal).toBe(o.lines.reduce((s, l) => s + l.lineTotal, 0));
      if (o.customerType === "wholesale") {
        expect(o.totals.subtotal).toBeGreaterThanOrEqual(seedSettings.wholesaleMinimumOrder);
      }
    }
    expect(buildSeedOrders(NOW).orders).toEqual(orders);
  });
});
