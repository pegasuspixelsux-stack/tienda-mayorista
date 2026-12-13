import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings, seedUsers } from "../src/data/catalog";
import { discountedPrice, effectiveTier, priceProduct, quoteOrder } from "../src/lib/pricing";

const product = seedProducts[0];
const wholesale = seedUsers.find((u) => u.id === "may-norte")!;
const quote = (customer: typeof wholesale | null, extra: object = {}, quantity = 100) =>
  quoteOrder({
    items: [{ productId: product.id, quantity }],
    products: seedProducts,
    categories: seedCategories,
    settings: { ...seedSettings, shippingFee: 600, ...extra },
    customer,
  });

describe("precios por nivel", () => {
  it("el invitado paga el precio público y no tiene tope de unidades", () => {
    const result = quote(null, {}, 5000);
    expect(result.tier).toBe(1);
    expect(result.lines[0].unitPrice).toBe(product.basePrice);
    expect(result.issues).toEqual([]);
  });
  it("el mayorista recibe el descuento de su nivel", () => {
    expect(quote(wholesale).lines[0].unitPrice).toBe(discountedPrice(product.basePrice, seedSettings.tierDiscounts[4]));
    expect(priceProduct(product, 5, seedSettings).discountPercent).toBeCloseTo(22, 0);
  });
  it("una cuenta suspendida no tiene descuento ni puede pedir", () => {
    const suspended = { ...wholesale, status: "suspended" as const };
    expect(effectiveTier(suspended)).toBe(1);
    expect(quote(suspended).issues).toContainEqual({ code: "account_suspended" });
  });
  it("avisa del mínimo mayorista", () => {
    expect(quote(wholesale, {}, 1).issues[0]).toMatchObject({ code: "below_wholesale_minimum" });
  });
  it("no deja pedir productos ocultos ni de categorías ocultas", () => {
    const result = quoteOrder({
      items: [{ productId: product.id, quantity: 1 }], products: seedProducts, settings: seedSettings, customer: null,
      categories: seedCategories.map((c) => ({ ...c, active: c.id !== product.categoryId })),
    });
    expect(result.issues).toContainEqual({ code: "unavailable", productId: product.id });
  });
  it("suma el impuesto a los productos o lo informa incluido", () => {
    const price = product.basePrice;
    expect(quote(null, {}, 1).totals.tax).toBeUndefined();
    expect(quote(null, { taxPercent: 22 }, 1).totals.total).toBe(price + 600 + Math.round(price * 0.22));
    expect(quote(null, { taxPercent: 22, taxIncluded: true }, 1).totals.total).toBe(price + 600);
  });
});

describe("exención de impuesto por RUT", () => {
  const base = {
    items: [{ productId: seedProducts[0].id, quantity: 1 }],
    products: seedProducts,
    categories: seedCategories,
  };
  const settings = { ...seedSettings, shippingFee: 600, taxPercent: 22, wholesaleMinimumOrder: 0 };
  const wholesale = { role: "wholesale" as const, status: "active" as const, priceTier: 1 as const, taxId: "211234560018" };
  const run = (customer: typeof wholesale | null, extra: object = {}) =>
    quoteOrder({ ...base, customer, taxExempt: true, settings: { ...settings, ...extra } }).totals;

  it("no suma el impuesto a un mayorista con RUT", () => {
    const totals = run(wholesale);
    expect(totals.tax).toBe(0);
    expect(totals.total).toBe(totals.subtotal + 600);
  });

  it("lo descuenta si el precio ya lo incluía", () => {
    const totals = run(wholesale, { taxIncluded: true });
    expect(totals.total).toBe(totals.subtotal + 600 - totals.taxExempt!);
    expect(totals.taxExempt).toBe(Math.round((totals.subtotal * 22) / 122));
  });

  it("se ignora sin RUT o sin cuenta", () => {
    expect(run({ ...wholesale, taxId: "" }).taxExempt).toBeUndefined();
    expect(run(null).taxExempt).toBeUndefined();
  });
});
