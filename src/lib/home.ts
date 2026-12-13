/** Selecciones de la portada: reglas deterministas sobre catálogo y pedidos. */
import type { Product } from "../types";
import type { PriceResult } from "./pricing";

/** Productos con descuento en el nivel actual, de mayor a menor. */
export function bestDiscounts(products: readonly Product[], priceOf: (product: Product) => PriceResult): Product[] {
  return products
    .filter((p) => priceOf(p).savingsPerUnit > 0)
    .sort((a, b) => priceOf(b).discountPercent - priceOf(a).discountPercent);
}
