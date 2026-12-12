import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts } from "../src/data/catalog";
import { planSeed } from "../src/lib/seed-inventory";

describe("inventario de ejemplo", () => {
  it("carga todo en una base vacía y nada si ya está", () => {
    const empty = planSeed([], []);
    expect([empty.categories.length, empty.products.length, empty.costs.length]).toEqual([6, 24, 24]);
    expect(planSeed(seedCategories, seedProducts)).toEqual({ categories: [], products: [], costs: [] });
  });
  it("respeta lo existente, también si coincide el SKU o el EAN", () => {
    const own = [{ ...seedProducts[0], id: "mio" }, { ...seedProducts[1], id: "otro", sku: "X" }];
    const plan = planSeed([], own);
    expect(plan.products).toHaveLength(22);
    expect(plan.costs.some((c) => c.productId === seedProducts[0].id)).toBe(false);
  });
});
