import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIER_DISCOUNTS,
  discountedPrice,
  effectiveTier,
  formatMoney,
  priceAllTiers,
  priceProduct,
  quoteOrder,
} from "../src/lib/pricing";
import type { Category, Product, StoreSettings, UserProfile } from "../src/types";

const category: Category = {
  id: "bebidas",
  name: "Bebidas",
  slug: "bebidas",
  sortOrder: 1,
  active: true,
};

const product: Product = {
  id: "p1",
  name: "Agua",
  sku: "BEB-001",
  ean13: "2000000000015",
  categoryId: "bebidas",
  description: "",
  unit: "Caja x 24",
  stock: 10,
  minStock: 2,
  basePrice: 1000,
  imageUrls: [],
  active: true,
  createdAt: 0,
  updatedAt: 0,
};

const settings: StoreSettings = {
  businessName: "Tienda",
  phone: "",
  address: "",
  currency: "USD",
  locale: "en-US",
  shippingFee: 500,
  wholesaleMinimumOrder: 5000,
  tierDiscounts: DEFAULT_TIER_DISCOUNTS,
  paymentMethods: { transfer: true, cash_on_delivery: true, card_on_delivery: false, external_gateway: false },
  whatsappTemplate: "",
};

const wholesale: UserProfile = {
  id: "u1",
  role: "wholesale",
  status: "active",
  priceTier: 3,
  displayName: "Mayorista",
  paymentTerms: "net_15",
  creditLimit: 0,
  favoriteProductIds: [],
  createdAt: 0,
};

const context = { settings, categories: [category] };

describe("effectiveTier", () => {
  it("usa el nivel 1 para visitantes", () => {
    expect(effectiveTier(null)).toBe(1);
  });
  it("usa el nivel asignado a una cuenta activa", () => {
    expect(effectiveTier(wholesale)).toBe(3);
  });
  it("baja a nivel 1 una cuenta suspendida", () => {
    expect(effectiveTier({ ...wholesale, status: "suspended" })).toBe(1);
  });
});

describe("discountedPrice", () => {
  it("redondea al centavo", () => {
    expect(discountedPrice(999, 22)).toBe(779); // 779.22
    expect(discountedPrice(1005, 10)).toBe(905); // 904.5
  });
  it("limita el porcentaje al rango 0-100", () => {
    expect(discountedPrice(1000, -5)).toBe(1000);
    expect(discountedPrice(1000, 150)).toBe(0);
  });
});

describe("priceProduct", () => {
  it("aplica los porcentajes globales por defecto", () => {
    const prices = priceAllTiers(product, context).map((p) => p.unitPrice);
    expect(prices).toEqual([1000, 950, 900, 850, 780]);
  });

  it("la categoría sustituye solo los niveles que define", () => {
    const ctx = { settings, categories: [{ ...category, tierDiscounts: { 3: 12 } }] };
    expect(priceProduct(product, 3, ctx)).toMatchObject({ unitPrice: 880, source: "category" });
    expect(priceProduct(product, 2, ctx)).toMatchObject({ unitPrice: 950, source: "global" });
  });

  it("el producto tiene prioridad sobre la categoría", () => {
    const ctx = { settings, categories: [{ ...category, tierDiscounts: { 3: 12 } }] };
    const special: Product = { ...product, tierOverrides: { 3: { type: "percent", value: 20 } } };
    expect(priceProduct(special, 3, ctx)).toMatchObject({ unitPrice: 800, source: "product" });
  });

  it("admite precio fijo y calcula el porcentaje equivalente", () => {
    const special: Product = { ...product, tierOverrides: { 4: { type: "price", value: 750 } } };
    expect(priceProduct(special, 4, context)).toMatchObject({
      unitPrice: 750,
      discountPercent: 25,
      savingsPerUnit: 250,
    });
  });

  it("un precio fijo nunca supera el precio de lista", () => {
    const special: Product = { ...product, tierOverrides: { 2: { type: "price", value: 1500 } } };
    expect(priceProduct(special, 2, context)).toMatchObject({ unitPrice: 1000, discountPercent: 0 });
  });
});

describe("quoteOrder", () => {
  const quote = (quantity: number, customer: UserProfile | null = wholesale) =>
    quoteOrder({
      items: [{ productId: "p1", quantity }],
      products: [product],
      customer,
      ...context,
    });

  it("calcula ahorro, envío y total según el nivel", () => {
    const result = quote(10);
    expect(result.totals).toEqual({
      listSubtotal: 10000,
      savings: 1000,
      subtotal: 9000,
      shipping: 500,
      total: 9500,
    });
    expect(result.issues).toEqual([]);
  });

  it("exige el mínimo mayorista", () => {
    expect(quote(2).issues).toEqual([
      { code: "below_wholesale_minimum", minimum: 5000, subtotal: 1800 },
    ]);
  });

  it("no exige mínimo al minorista", () => {
    expect(quote(1, null).issues).toEqual([]);
  });

  it("rechaza cantidades superiores al stock", () => {
    expect(quote(11).issues).toContainEqual({
      code: "insufficient_stock",
      productId: "p1",
      available: 10,
    });
  });

  it("suma líneas repetidas antes de validar el stock", () => {
    const result = quoteOrder({
      items: [
        { productId: "p1", quantity: 6 },
        { productId: "p1", quantity: 6 },
      ],
      products: [product],
      customer: wholesale,
      ...context,
    });
    expect(result.lines).toHaveLength(1);
    expect(result.issues).toContainEqual({ code: "insufficient_stock", productId: "p1", available: 10 });
  });

  it.each([0, -1, 1.5, Number.NaN])("rechaza la cantidad %s", (quantity) => {
    const result = quote(quantity);
    expect(result.issues).toContainEqual({ code: "invalid_quantity", productId: "p1" });
    expect(result.lines).toEqual([]);
  });

  it("rechaza productos inexistentes o pausados", () => {
    const result = quoteOrder({
      items: [
        { productId: "nope", quantity: 1 },
        { productId: "p1", quantity: 1 },
      ],
      products: [{ ...product, active: false }],
      customer: null,
      ...context,
    });
    expect(result.issues).toEqual([
      { code: "unavailable", productId: "nope" },
      { code: "unavailable", productId: "p1" },
    ]);
    expect(result.totals.total).toBe(0);
  });

  it("marca el carrito vacío y no cobra envío", () => {
    const result = quoteOrder({ items: [], products: [], customer: null, ...context });
    expect(result.issues).toEqual([{ code: "empty_cart" }]);
    expect(result.totals.total).toBe(0);
  });

  it("rechaza pedidos de una cuenta suspendida", () => {
    expect(quote(1, { ...wholesale, status: "suspended" }).issues).toContainEqual({
      code: "account_suspended",
    });
  });
});

describe("formatMoney", () => {
  it("formatea centavos con la moneda configurada", () => {
    expect(formatMoney(123456, settings)).toBe("$1,234.56");
  });
});
