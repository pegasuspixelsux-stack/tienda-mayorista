/**
 * Datos de producto por EAN-13, sin IA:
 * caché propia -> Open Food Facts -> Open Products Facts.
 *
 * Se ejecuta en el servidor (el navegador no permite fijar User-Agent).
 */

import { isInternalEAN13, validateEAN13 } from "./ean13";

export const LOOKUP_USER_AGENT = "PegasusPixelsCatalog/1.0";

export type LookupSource = "catalog" | "openfoodfacts" | "openproductsfacts";

export interface LookupResult {
  name: string;
  brand?: string;
  quantity?: string;
  imageUrl?: string;
  categorySuggested?: string;
  source: LookupSource;
}

export interface LookupCache {
  get(ean13: string): Promise<LookupResult | null>;
  set(ean13: string, result: LookupResult): Promise<void>;
}

const SOURCES = [
  { source: "openfoodfacts", host: "world.openfoodfacts.org" },
  { source: "openproductsfacts", host: "world.openproductsfacts.org" },
] as const;

const IMAGE_HOSTS = ["images.openfoodfacts.org", "images.openproductsfacts.org"];

/** Lista cerrada para el proxy de imágenes (evita peticiones a destinos arbitrarios). */
export function isAllowedImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      IMAGE_HOSTS.includes(url.hostname)
    );
  } catch {
    return false;
  }
}

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : undefined;

function cleanCategory(tags: unknown): string | undefined {
  const tag = Array.isArray(tags) ? text(tags[0]) : undefined;
  const name = tag?.replace(/^[a-z]{2,3}:/, "").replace(/-/g, " ");
  return name ? name[0].toUpperCase() + name.slice(1) : undefined;
}

function normalize(product: Record<string, unknown>, source: LookupSource): LookupResult | null {
  const name = text(product.product_name_es) ?? text(product.product_name);
  if (!name) return null;
  const imageUrl = text(product.image_front_url) ?? text(product.image_url);
  const result: LookupResult = {
    name,
    brand: text(product.brands),
    quantity: text(product.quantity),
    imageUrl: imageUrl && isAllowedImageUrl(imageUrl) ? imageUrl : undefined,
    categorySuggested: cleanCategory(product.categories_tags),
    source,
  };
  // Sin claves vacías: Firestore no admite undefined.
  return Object.fromEntries(
    Object.entries(result).filter(([, value]) => value !== undefined),
  ) as unknown as LookupResult;
}

export async function lookupProductByEAN13(
  ean13: string,
  { cache, fetcher = fetch }: { cache?: LookupCache; fetcher?: typeof fetch } = {},
): Promise<LookupResult | null> {
  if (!validateEAN13(ean13)) return null;

  const cached = await cache?.get(ean13);
  if (cached) return cached;
  // Los códigos internos solo existen en esta tienda.
  if (isInternalEAN13(ean13)) return null;

  for (const { source, host } of SOURCES) {
    const response = await fetcher(`https://${host}/api/v2/product/${ean13}.json`, {
      headers: { "User-Agent": LOOKUP_USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) continue;
    if (!response.ok) throw new Error(`${host} respondió ${response.status}`);

    const data = await response.json();
    if (data.status !== 1 || !data.product) continue;
    const result = normalize(data.product, source);
    if (!result) continue;
    await cache?.set(ean13, result);
    return result;
  }
  return null;
}
