import type { Product } from "../types";
import { validateEAN13 } from "./ean13";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Búsqueda determinista. Un EAN-13 válido y existente devuelve solo ese producto. */
export function searchProducts(
  products: readonly Product[],
  query: string,
  limit = Infinity,
  { includePaused = false }: { includePaused?: boolean } = {},
): Product[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const active = products.filter((p) => includePaused || p.active);

  if (validateEAN13(q)) {
    const exact = active.find((p) => p.ean13 === q);
    if (exact) return [exact];
  }

  const words = q.split(/\s+/);
  return active
    .map((product) => {
      const name = normalize(product.name);
      const sku = normalize(product.sku);
      const haystack = `${name} ${sku} ${product.ean13} ${normalize(product.brand ?? "")}`;
      if (!words.every((word) => haystack.includes(word))) return null;
      const score = sku === q ? 3 : name.startsWith(q) ? 2 : name.includes(q) ? 1 : 0;
      return { product, score };
    })
    .filter((match) => match !== null)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, "es"))
    .slice(0, limit)
    .map((match) => match.product);
}
