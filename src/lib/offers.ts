/** Las cinco ofertas de la portada. Se guardan en settings/offers. */
import type { Category, FrontOffer, OfferCorner, OfferTone, Product } from "../types";
import { parseMoney } from "./csv";

export const OFFER_SLOTS = 5;

export const OFFER_CORNERS: Record<OfferCorner, { label: string; css: string }> = {
  "top-right": { label: "Arriba a la derecha", css: "top right" },
  "bottom-left": { label: "Abajo a la izquierda", css: "bottom left" },
  "top-left": { label: "Arriba a la izquierda", css: "top left" },
  "bottom-right": { label: "Abajo a la derecha", css: "bottom right" },
};

// Colores elegidos para que el texto tenga al menos 4,5:1 de contraste.
export const OFFER_TONES: Record<OfferTone, { label: string; from: string; to: string; ink: string }> = {
  amber: { label: "Ámbar cálido", from: "#ffe08a", to: "#ffad33", ink: "#1d1d1f" },
  green: { label: "Verde fresco", from: "#157f3b", to: "#06361a", ink: "#ffffff" },
  cobalt: { label: "Azul cobalto", from: "#1e5fd1", to: "#0a2a66", ink: "#ffffff" },
  red: { label: "Rojo intenso", from: "#c4202b", to: "#5f0a13", ink: "#ffffff" },
  violet: { label: "Violeta", from: "#6d28d9", to: "#2e1065", ink: "#ffffff" },
};

export const gradientCss = (corner: OfferCorner, tone: OfferTone) =>
  `radial-gradient(circle at ${OFFER_CORNERS[corner].css}, ${OFFER_TONES[tone].from}, ${OFFER_TONES[tone].to} 78%)`;

const LOOKS: Pick<FrontOffer, "badge" | "corner" | "tone">[] = [
  { badge: "OFERTA DEL DÍA", corner: "top-right", tone: "amber" },
  { badge: "PACK AHORRO", corner: "bottom-left", tone: "green" },
  { badge: "DESTACADO", corner: "top-left", tone: "cobalt" },
  { badge: "IMPERDIBLE", corner: "bottom-right", tone: "red" },
  { badge: "RECOMENDADO", corner: "top-right", tone: "violet" },
];

export const blankOffer = (slot: number): FrontOffer => ({
  ...LOOKS[slot % LOOKS.length], productId: "", title: "", subtitle: "",
});

/** Sin ofertas configuradas se destacan productos con foto, a su precio normal. */
export function defaultOffers(products: readonly Product[]): FrontOffer[] {
  const pictured = products.filter((p) => p.imageUrls.length > 0);
  return [...pictured, ...products.filter((p) => !p.imageUrls.length)]
    .slice(0, OFFER_SLOTS)
    .map((p, slot) => ({ ...blankOffer(slot), productId: p.id }));
}

/** La categoría con este slug decide qué productos salen en las ofertas. */
export const OFFERS_SLUG = "ofertas";

/** Productos de la categoría Ofertas; vacío si no existe o no tiene. */
export function offerCategoryProducts(products: readonly Product[], categories: readonly Category[]): Product[] {
  const category = categories.find((c) => c.slug === OFFERS_SLUG && c.active);
  return category ? products.filter((p) => p.categoryId === category.id) : [];
}

/**
 * Los cinco slides. Con categoría Ofertas salen solo de ella: primero los
 * configurados y el resto se completa. Sin ella, los configurados o, si no
 * hay ninguno, productos del catálogo.
 */
export function offerSlides(
  offers: readonly FrontOffer[],
  products: readonly Product[],
  categories: readonly Category[],
): { offer: FrontOffer; product: Product }[] {
  const category = offerCategoryProducts(products, categories);
  const pool = category.length ? category : products;
  const chosen = offers.filter((o) => pool.some((p) => p.id === o.productId));
  const fill = category.length || !chosen.length
    ? defaultOffers(pool.filter((p) => !chosen.some((o) => o.productId === p.id)))
    : [];
  return [...chosen, ...fill.map((o, i) => ({ ...blankOffer(chosen.length + i), productId: o.productId }))]
    .slice(0, OFFER_SLOTS)
    .map((offer) => ({ offer, product: pool.find((p) => p.id === offer.productId)! }));
}

/** Precio promocional por producto. */
export function promoPrices(offers: readonly FrontOffer[]): Record<string, number> {
  return Object.fromEntries(offers.flatMap((o) => (o.promoPrice ? [[o.productId, o.promoPrice]] : [])));
}

export interface OfferDraft extends Omit<FrontOffer, "promoPrice"> {
  price: string;
}

export const toOfferDraft = (offer: FrontOffer): OfferDraft => {
  const { promoPrice, ...rest } = offer;
  return { ...rest, price: promoPrice ? (promoPrice / 100).toFixed(2) : "" };
};

export function parseOffers(
  drafts: readonly OfferDraft[],
  products: readonly Product[],
): { offers: FrontOffer[] } | { error: string } {
  const offers: FrontOffer[] = [];
  for (const [index, { price, ...draft }] of drafts.entries()) {
    if (!draft.productId) continue;
    const name = `Oferta ${index + 1}`;
    const product = products.find((p) => p.id === draft.productId);
    if (!product) return { error: `${name}: el producto ya no existe.` };
    if (offers.some((o) => o.productId === product.id)) return { error: `${name}: ese producto ya está en otra oferta.` };
    let promoPrice: number | null = null;
    if (price.trim()) {
      promoPrice = parseMoney(price);
      if (!promoPrice || promoPrice >= product.basePrice) {
        return { error: `${name}: el precio promocional debe ser menor que el precio público.` };
      }
    }
    offers.push({
      ...draft,
      badge: draft.badge.trim().slice(0, 24),
      title: draft.title.trim().slice(0, 60),
      subtitle: draft.subtitle.trim().slice(0, 90),
      ...(promoPrice && { promoPrice }),
    });
  }
  return { offers };
}
