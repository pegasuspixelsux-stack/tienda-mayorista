import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings } from "../src/data/catalog";
import { quoteOrder } from "../src/lib/pricing";
import { deliveryTotals, normalizeOrderNumber, orderNumber, PICKUP } from "../src/lib/order-number";
import { parseOrderRequest } from "../src/lib/order-request";
import { parseWholesaleRequest } from "../src/lib/wholesale-request";

const order = {
  requestId: "abcdefgh1234",
  items: [{ productId: "p1", quantity: 2 }],
  paymentMethod: "card_on_delivery",
  deliveryAddress: "Retiro en local",
  notes: "",
  expectedTotal: 100,
};

describe("compra de invitado", () => {
  it("numera y reconoce el número de orden", () => {
    expect(orderNumber(2026, 42)).toBe("ORD-2026-0042");
    expect(normalizeOrderNumber(" ord-2026-0042 ")).toBe("ORD-2026-0042");
    expect(normalizeOrderNumber("P-1001")).toBe("P-1001");
    expect(normalizeOrderNumber("cualquiera")).toBeNull();
  });
  it("no cobra envío al retirar en local", () => {
    const totals = { shipping: 600, total: 3360 };
    expect(deliveryTotals(totals, PICKUP)).toEqual({ shipping: 0, total: 2760 });
    expect(deliveryTotals(totals, "Calle 1")).toEqual(totals);
  });
  it("acepta nombre y teléfono válidos y el pago con POS", () => {
    expect(parseOrderRequest({ ...order, customerName: " Ana ", customerPhone: "+59899123456" }))
      .toMatchObject({ customerName: "Ana", customerPhone: "+59899123456", paymentMethod: "card_on_delivery" });
    expect(parseOrderRequest({ ...order, customerPhone: "099" })).toBeNull();
  });
});

describe("impuesto y envío configurables", () => {
  const quote = (tax: { taxPercent?: number; taxIncluded?: boolean }) =>
    quoteOrder({
      items: [{ productId: seedProducts[0].id, quantity: 1 }],
      products: seedProducts,
      categories: seedCategories,
      settings: { ...seedSettings, shippingFee: 600, ...tax },
      customer: null,
    }).totals;
  const price = seedProducts[0].basePrice;

  it("sin impuesto configurado no agrega nada", () => {
    expect(quote({ taxPercent: 0 })).toMatchObject({ total: price + 600 });
    expect(quote({}).tax).toBeUndefined();
  });
  it("lo suma a los productos, no al envío", () => {
    const tax = Math.round(price * 0.22);
    expect(quote({ taxPercent: 22 })).toMatchObject({ tax, total: price + 600 + tax });
  });
  it("incluido en el precio: se informa sin sumarlo", () => {
    expect(quote({ taxPercent: 22, taxIncluded: true })).toMatchObject({ tax: Math.round((price * 22) / 122), total: price + 600 });
  });
});

describe("solicitud mayorista", () => {
  const data = { businessName: "Almacén Sol", contactName: "Ana", phone: "+59899123456", address: "Centro", activity: "Kiosco" };
  it("exige todos los campos y un teléfono válido", () => {
    expect(parseWholesaleRequest(data)).toEqual(data);
    expect(parseWholesaleRequest({ ...data, activity: " " })).toBeNull();
    expect(parseWholesaleRequest({ ...data, phone: "abc" })).toBeNull();
    expect(parseWholesaleRequest({ ...data, role: "wholesale", priceTier: 5 })).toEqual(data);
  });
});
