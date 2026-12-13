import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings, seedUsers } from "../src/data/catalog";
import { blankOffer, offerSlides, parseOffers, toOfferDraft } from "../src/lib/offers";
import { priceProduct, quoteOrder } from "../src/lib/pricing";

const [product, other] = seedProducts;
const offer = (promoPrice?: number) => ({ ...blankOffer(0), productId: product.id, ...(promoPrice && { promoPrice }) });
const priced = (tier: 1 | 5, promo: number) =>
  priceProduct(product, tier, { tierDiscounts: seedSettings.tierDiscounts, offers: [offer(promo)] });

describe("precio de oferta", () => {
  it("lo paga el invitado y no se suma al nivel: gana el menor", () => {
    const half = Math.round(product.basePrice / 2);
    expect(priced(1, half)).toMatchObject({ unitPrice: half, listPrice: product.basePrice, promo: true });
    expect(priced(5, half)).toMatchObject({ unitPrice: half, promo: true });
    expect(priced(5, product.basePrice - 1).promo).toBe(false);
    expect(priced(5, product.basePrice - 1).unitPrice).toBeLessThan(product.basePrice - 1);
  });
  it("el pedido cobra el precio de oferta", () => {
    const quote = quoteOrder({
      items: [{ productId: product.id, quantity: 3 }], products: seedProducts, categories: seedCategories,
      customer: seedUsers.find((u) => u.role === "wholesale")!, settings: { ...seedSettings, offers: [offer(100)] },
    });
    expect(quote.lines[0]).toMatchObject({ unitPrice: 100, lineTotal: 300 });
  });
});

describe("edición de ofertas", () => {
  const draft = (price: string) => ({ ...toOfferDraft(offer()), price });
  it("guarda el precio en centavos y omite los huecos", () => {
    const empty = toOfferDraft(blankOffer(1));
    expect(parseOffers([draft("0,50"), empty], seedProducts)).toMatchObject({ offers: [{ promoPrice: 50 }] });
    expect(parseOffers([draft("")], seedProducts)).toMatchObject({ offers: [{ productId: product.id }] });
  });
  it("rechaza precios que no rebajan, productos repetidos o borrados", () => {
    expect(parseOffers([draft(String(product.basePrice))], seedProducts)).toHaveProperty("error");
    expect(parseOffers([draft("0")], seedProducts)).toHaveProperty("error");
    expect(parseOffers([draft(""), draft("")], seedProducts)).toHaveProperty("error");
    expect(parseOffers([draft("")], [other])).toHaveProperty("error");
  });
});

describe("categoría Ofertas", () => {
  const category = { ...seedCategories[0], id: "c-of", slug: "ofertas", name: "Ofertas", active: true };
  const categories = [...seedCategories, category];
  const inOffers = (ids: string[]) => seedProducts.map((p) => (ids.includes(p.id) ? { ...p, categoryId: "c-of" } : p));
  const ids = (list: { product: { id: string } }[]) => list.map((s) => s.product.id);

  it("los bloques salen solo de ella, con lo configurado primero", () => {
    const [a, b, c] = seedProducts.slice(3, 6).map((p) => p.id);
    const chosen = [{ ...offer(), productId: c }, { ...offer(), productId: product.id }];
    expect(ids(offerSlides(chosen, inOffers([a, b, c]), categories))).toEqual([c, a, b]);
    expect(ids(offerSlides([], inOffers([b]), categories))).toEqual([b]);
  });
  it("sin productos en ella se usa el resto del catálogo", () => {
    expect(ids(offerSlides([offer()], seedProducts, categories))).toEqual([product.id]);
    expect(offerSlides([], seedProducts, seedCategories)).toHaveLength(5);
  });
});
