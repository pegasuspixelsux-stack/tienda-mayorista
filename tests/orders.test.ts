import { describe, expect, it } from "vitest";
import { seedSettings } from "../src/data/catalog";
import { buildSeedOrders } from "../src/data/orders";
import { setCartQuantity } from "../src/lib/cart";
import { deliveryTotals, normalizeOrderNumber, orderNumber, PICKUP } from "../src/lib/order-number";
import { parseOrderRequest } from "../src/lib/order-request";
import { canMoveTo, filterOrders, orderMessage, whatsappUrl } from "../src/lib/orders-admin";
import { normalizePhone } from "../src/lib/phone";
import { nextPinFailure } from "../src/lib/pin-lockout";
import type { Order } from "../src/types";

const order = (patch: Partial<Order> = {}) => ({
  number: "ORD-1024", customerName: "Ana", customerPhone: "+59899123456", status: "pending_payment",
  paymentMethod: "transfer", deliveryAddress: "Calle 1", totals: { total: 2500 }, ...patch,
}) as Order;

describe("estados y cobro", () => {
  it("nada sale a reparto sin el pago confirmado", () => {
    expect(canMoveTo("pending_payment", "delivering")).toBe(false);
    expect(canMoveTo("cancelled", "delivering")).toBe(false);
    expect(canMoveTo("paid", "delivering")).toBe(true);
    expect(canMoveTo("pending_payment", "paid")).toBe(true);
  });
  it("el mensaje lleva número, total y los datos para pagar", () => {
    const settings = { ...seedSettings, bankDetails: "Banco X 123", mercadoPago: "tienda.mp" };
    const text = orderMessage(order(), settings);
    expect(text).toContain("ORD-1024");
    expect(text).toContain("25.00");
    expect(text).toContain("Banco X 123");
    expect(orderMessage(order({ paymentMethod: "mercado_pago" }), settings)).toContain("tienda.mp");
    expect(orderMessage(order({ paymentMethod: "cash" }), settings)).toMatch(/en efectivo/);
    expect(orderMessage(order({ status: "paid" }), settings)).toMatch(/está confirmado/);
    expect(whatsappUrl(order(), settings)).toContain("wa.me/59899123456");
    expect(whatsappUrl(order({ customerPhone: undefined }), settings)).toBeNull();
  });
  it("filtra por estado y busca por número o cliente", () => {
    const list = [order(), order({ number: "ORD-1025", customerName: "El Sol", status: "paid" })];
    expect(filterOrders(list, { status: "paid" })).toEqual([list[1]]);
    expect(filterOrders(list, { search: "1024" })).toEqual([list[0]]);
  });
});

describe("pedido", () => {
  it("numera desde ORD-1001 y entiende lo que escribe el cliente", () => {
    expect(orderNumber(1)).toBe("ORD-1001");
    for (const text of ["ORD-1001", " ord 1001 ", "1001"]) expect(normalizeOrderNumber(text)).toBe("ORD-1001");
    expect(normalizeOrderNumber("hola")).toBeNull();
  });
  it("no cobra envío al retirar en local", () => {
    const totals = { shipping: 600, total: 3360 };
    expect(deliveryTotals(totals, PICKUP)).toEqual({ shipping: 0, total: 2760 });
    expect(deliveryTotals(totals, "Calle 1")).toEqual(totals);
  });
  const valid = {
    requestId: "abc12345", items: [{ productId: "beb-001", quantity: 2 }], paymentMethod: "check",
    deliveryAddress: " Calle 1 ", notes: "", expectedTotal: 2040,
  };
  it("acepta los cuatro medios de pago y recorta textos", () => {
    for (const paymentMethod of ["mercado_pago", "cash", "check", "transfer"]) {
      expect(parseOrderRequest({ ...valid, paymentMethod })?.deliveryAddress).toBe("Calle 1");
    }
  });
  it.each([
    null, { ...valid, items: [] }, { ...valid, items: [{ productId: "a/b", quantity: 1 }] },
    { ...valid, items: [{ productId: "a", quantity: 1.5 }] }, { ...valid, paymentMethod: "bitcoin" },
    { ...valid, deliveryAddress: "  " }, { ...valid, requestId: "../x" }, { ...valid, notes: "x".repeat(501) },
  ])("rechaza %#", (body) => {
    expect(parseOrderRequest(body)).toBeNull();
  });
  it("el carrito no tiene límite de inventario", () => {
    expect(setCartQuantity([], "a", 500)).toEqual([{ productId: "a", quantity: 500 }]);
    expect(setCartQuantity([{ productId: "a", quantity: 1 }], "a", 0)).toEqual([]);
  });
  it("los pedidos de demostración son repetibles", () => {
    const now = Date.UTC(2026, 11, 12);
    const { orders } = buildSeedOrders(now);
    expect(orders.length).toBeGreaterThan(10);
    expect(buildSeedOrders(now).orders).toEqual(orders);
    for (const o of orders) expect(o.totals.total).toBe(o.totals.subtotal + o.totals.shipping);
  });
});

describe("acceso", () => {
  it("bloquea el PIN tras varios fallos", () => {
    expect(nextPinFailure(4, 0)).toEqual({ failedAttempts: 5, lockedUntil: 900_000 });
    expect(nextPinFailure(19, 0).lockedUntil).toBe(Number.MAX_SAFE_INTEGER);
  });
  it("normaliza teléfonos", () => {
    expect(normalizePhone("555 010-0021", "+1")).toBe("+15550100021");
    expect(normalizePhone("abc", "+1")).toBeNull();
  });
});
