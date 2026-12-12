/** Selecciones de la portada: reglas deterministas sobre catálogo y pedidos. */
import type { Order, Product } from "../types";
import type { PriceResult } from "./pricing";

/** Lo más pedido por el cliente y, después, sus favoritos. */
export function reorderProducts(
  products: readonly Product[],
  ownOrders: readonly Order[],
  favoriteIds: readonly string[],
): Product[] {
  const totals = new Map<string, number>();
  for (const order of ownOrders) {
    if (order.status === "cancelled") continue;
    for (const line of order.lines) totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantity);
  }
  const bought = [...totals].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return [...new Set([...bought, ...favoriteIds])]
    .map((id) => products.find((p) => p.id === id))
    .filter((p) => p !== undefined);
}

/** Productos con descuento en el nivel actual, de mayor a menor. */
export function bestDiscounts(products: readonly Product[], priceOf: (product: Product) => PriceResult): Product[] {
  return products
    .filter((p) => priceOf(p).savingsPerUnit > 0)
    .sort((a, b) => priceOf(b).discountPercent - priceOf(a).discountPercent);
}
