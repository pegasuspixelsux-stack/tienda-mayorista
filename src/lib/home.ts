/** Selecciones de la portada: reglas deterministas sobre catálogo y pedidos. */
import type { Category, Order, Product } from "../types";
import type { PriceResult } from "./pricing";

export function salesByProduct(orders: readonly Order[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    for (const line of order.lines) {
      totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantity);
    }
  }
  return totals;
}

export function bestSellers(products: readonly Product[], categoryId?: string): Product[] {
  return products
    .filter((p) => (p.salesCount ?? 0) > 0 && (!categoryId || p.categoryId === categoryId))
    .sort((a, b) => b.salesCount! - a.salesCount!);
}

export function topCategory(
  products: readonly Product[],
  categories: readonly Category[],
): Category | undefined {
  const total = (id: string) =>
    products.reduce((sum, p) => sum + (p.categoryId === id ? (p.salesCount ?? 0) : 0), 0);
  return [...categories].sort((a, b) => total(b.id) - total(a.id))[0];
}

/** Lo más comprado por el cliente y, después, sus favoritos. */
export function reorderProducts(
  products: readonly Product[],
  ownOrders: readonly Order[],
  favoriteIds: readonly string[],
): Product[] {
  const bought = [...salesByProduct(ownOrders)].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return [...new Set([...bought, ...favoriteIds])]
    .map((id) => products.find((p) => p.id === id))
    .filter((p) => p !== undefined);
}

/** Productos con stock y descuento en el nivel actual, de mayor a menor. */
export function bestDiscounts(
  products: readonly Product[],
  priceOf: (product: Product) => PriceResult,
): Product[] {
  return products
    .filter((p) => p.stock > 0 && priceOf(p).savingsPerUnit > 0)
    .sort((a, b) => priceOf(b).discountPercent - priceOf(a).discountPercent);
}
