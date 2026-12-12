import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings } from "../src/data/catalog";
import { bestSellers, bestDiscounts, reorderProducts, salesByProduct, topCategory } from "../src/lib/home";
import { calculateTierPrice } from "../src/lib/pricing";
import type { Order } from "../src/types";

const context = { settings: seedSettings, categories: seedCategories };
const order = (status: Order["status"], lines: [string, number][]) =>
  ({ status, lines: lines.map(([productId, quantity]) => ({ productId, quantity })) }) as Order;

const sold = salesByProduct([
  order("delivered", [["beb-001", 5], ["des-001", 2]]),
  order("pending", [["des-001", 4]]),
  order("cancelled", [["sna-001", 99]]),
]);
const products = seedProducts.map((p) => ({ ...p, salesCount: sold.get(p.id) ?? 0 }));

describe("portada", () => {
  it("cuenta las ventas sin los pedidos cancelados", () => {
    expect(sold.get("des-001")).toBe(6);
    expect(sold.has("sna-001")).toBe(false);
  });
  it("ordena los más vendidos y omite lo que nunca se vendió", () => {
    expect(bestSellers(products).map((p) => p.id)).toEqual(["des-001", "beb-001"]);
    expect(bestSellers(products, "bebidas").map((p) => p.id)).toEqual(["beb-001"]);
    expect(topCategory(products, seedCategories)?.id).toBe("despensa");
  });
  it("propone repetir lo más comprado y completa con favoritos, sin repetir", () => {
    const result = reorderProducts(
      products,
      [order("delivered", [["beb-002", 3]])],
      ["beb-002", "sna-001"],
    );
    expect(result.map((p) => p.id)).toEqual(["beb-002", "sna-001"]);
  });
  it("las ofertas salen del motor de precios según el nivel", () => {
    expect(bestDiscounts(products, (p) => calculateTierPrice(p, 1, context))).toEqual([]);
    const top = bestDiscounts(products, (p) => calculateTierPrice(p, 5, context));
    expect(calculateTierPrice(top[0], 5, context).discountPercent).toBe(25);
    expect(top.every((p) => p.stock > 0)).toBe(true);
  });
});
