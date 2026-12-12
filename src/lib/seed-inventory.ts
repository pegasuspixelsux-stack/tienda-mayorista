/** Qué falta del inventario de ejemplo: nunca se sobrescribe lo que ya existe. */
import { seedCategories, seedProductCosts, seedProducts } from "../data/catalog";
import type { Category, Product } from "../types";

export function planSeed(categories: readonly Category[], products: readonly Product[]) {
  const newCategories = seedCategories.filter(
    (c) => !categories.some((e) => e.id === c.id || e.slug === c.slug),
  );
  const newProducts = seedProducts.filter(
    (p) => !products.some((e) => e.id === p.id || e.ean13 === p.ean13 || e.sku === p.sku),
  );
  const ids = new Set(newProducts.map((p) => p.id));
  return {
    categories: newCategories,
    products: newProducts,
    costs: seedProductCosts.filter((c) => ids.has(c.productId)),
  };
}
