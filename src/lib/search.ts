import type { Product } from "../types";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Búsqueda determinista por nombre y presentación. */
export function searchProducts(
  products: readonly Product[],
  query: string,
  limit = Infinity,
  { includePaused = false }: { includePaused?: boolean } = {},
): Product[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  return products
    .filter((p) => includePaused || p.active)
    .map((product) => {
      const name = normalize(product.name);
      const haystack = `${name} ${normalize(product.unit)}`;
      if (!words.every((word) => haystack.includes(word))) return null;
      return { product, score: name.startsWith(q) ? 2 : name.includes(q) ? 1 : 0 };
    })
    .filter((match) => match !== null)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, "es"))
    .slice(0, limit)
    .map((match) => match.product);
}
