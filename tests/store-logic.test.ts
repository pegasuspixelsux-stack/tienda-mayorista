import { describe, expect, it } from "vitest";
import { seedProducts } from "../src/data/catalog";
import { setCartQuantity } from "../src/lib/cart";
import { parseOrderRequest } from "../src/lib/order-request";
import { normalizePhone } from "../src/lib/phone";
import { nextPinFailure } from "../src/lib/pin-lockout";
import { searchProducts } from "../src/lib/search";

describe("searchProducts", () => {
  it("ignora acentos y mayúsculas y exige todas las palabras", () => {
    expect(searchProducts(seedProducts, "CAFE molido").map((p) => p.sku)).toEqual(["BEB-004"]);
    expect(searchProducts(seedProducts, "cafe arroz")).toEqual([]);
  });
  it("prioriza la coincidencia exacta por EAN-13", () => {
    const target = seedProducts[5];
    expect(searchProducts(seedProducts, ` ${target.ean13} `)).toEqual([target]);
  });
  it("busca por SKU y omite pausados", () => {
    expect(searchProducts(seedProducts, "des-001")[0].sku).toBe("DES-001");
    expect(searchProducts([{ ...seedProducts[0], active: false }], "agua")).toEqual([]);
  });
  it("no devuelve nada con la búsqueda vacía", () => {
    expect(searchProducts(seedProducts, "  ")).toEqual([]);
  });
});

describe("setCartQuantity", () => {
  it("agrega, actualiza, limita al stock y elimina", () => {
    let cart = setCartQuantity([], "a", 2, 10);
    expect(cart).toEqual([{ productId: "a", quantity: 2 }]);
    cart = setCartQuantity(cart, "a", 50, 10);
    expect(cart).toEqual([{ productId: "a", quantity: 10 }]);
    expect(setCartQuantity(cart, "a", 0, 10)).toEqual([]);
    expect(setCartQuantity([], "a", 1, 0)).toEqual([]);
  });
});

describe("nextPinFailure", () => {
  it("bloquea cada 5 fallos con espera creciente", () => {
    expect(nextPinFailure(0, 1000)).toEqual({ failedAttempts: 1, lockedUntil: null });
    expect(nextPinFailure(4, 0)).toEqual({ failedAttempts: 5, lockedUntil: 900_000 });
    expect(nextPinFailure(9, 0)).toEqual({ failedAttempts: 10, lockedUntil: 1_800_000 });
  });
  it("tras 20 fallos queda bloqueado hasta que el admin restablezca el PIN", () => {
    expect(nextPinFailure(19, 0).lockedUntil).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("normalizePhone", () => {
  it("genera E.164 con el prefijo por defecto", () => {
    expect(normalizePhone("555 010-0021", "+1")).toBe("+15550100021");
    expect(normalizePhone("+52 (55) 1234 5678", "+1")).toBe("+525512345678");
  });
  it("rechaza entradas inválidas", () => {
    expect(normalizePhone("abc", "+1")).toBeNull();
    expect(normalizePhone("123", "+1")).toBeNull();
    expect(normalizePhone("555/../x0100021", "+1")).toBeNull();
  });
});

describe("parseOrderRequest", () => {
  const valid = {
    requestId: "abc12345",
    items: [{ productId: "beb-001", quantity: 2 }],
    paymentMethod: "transfer",
    deliveryAddress: " Calle 1 ",
    notes: "",
    expectedTotal: 2040,
  };
  it("acepta una petición válida y recorta textos", () => {
    expect(parseOrderRequest(valid)?.deliveryAddress).toBe("Calle 1");
  });
  it.each([
    null,
    { ...valid, items: [] },
    { ...valid, items: [{ productId: "a/b", quantity: 1 }] },
    { ...valid, items: [{ productId: "a", quantity: 1.5 }] },
    { ...valid, items: [{ productId: "a", quantity: 100_000 }] },
    { ...valid, paymentMethod: "bitcoin" },
    { ...valid, deliveryAddress: "  " },
    { ...valid, requestId: "../x" },
    { ...valid, notes: "x".repeat(501) },
  ])("rechaza %#", (body) => {
    expect(parseOrderRequest(body)).toBeNull();
  });
});
