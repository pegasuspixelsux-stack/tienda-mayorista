import { describe, expect, it } from "vitest";
import {
  inactiveWholesale, lowStock, periodStart, replenishment, salesSummary, slowMovers,
} from "../src/lib/analytics";
import { parseSettings, toSettingsForm } from "../src/lib/settings";
import { seedSettings } from "../src/data/catalog";
import type { Order, Product, UserProfile } from "../src/types";

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 12, 15, 0).getTime();

const order = (id: string, age: number, extra: Partial<Order> = {}, quantity = 2) =>
  ({
    id, customerId: "u1", customerType: "wholesale", priceTier: 3, status: "delivered",
    createdAt: NOW - age * DAY,
    totals: { subtotal: quantity * 100, shipping: 50, total: quantity * 100 + 50 },
    lines: [{ productId: "a", name: "A", quantity, unitPrice: 100, lineTotal: quantity * 100 }],
    ...extra,
  }) as Order;

const product = (id: string, extra: Partial<Product> = {}) =>
  ({ id, name: id, stock: 100, minStock: 10, active: true, createdAt: 0, ...extra }) as Product;

describe("analítica", () => {
  it("calcula el inicio de cada período en hora local", () => {
    expect(periodStart("today", NOW)).toBe(new Date(2026, 11, 12).getTime());
    expect(periodStart("7d", NOW)).toBe(new Date(2026, 11, 6).getTime());
    expect(periodStart("30d", NOW)).toBe(new Date(2026, 10, 13).getTime());
    expect(periodStart("month", NOW)).toBe(new Date(2026, 11, 1).getTime());
  });

  it("suma ventas sin envío ni cancelados, con margen según el costo guardado", () => {
    const result = salesSummary(
      [order("1", 0), order("2", 0, { customerType: "retail", priceTier: 1 }), order("3", 0, { status: "cancelled" })],
      { "1": { a: 60 } },
      { a: 70 },
    );
    expect(result).toMatchObject({ sales: 400, orders: 2, averageTicket: 200, margin: 140, marginPercent: 35, uncostedSales: 0 });
    expect(result.bySegment).toEqual({ wholesale: 200, retail: 200 });
    expect(result.byTier[3]).toBe(200);
    expect(result.byTier[1]).toBe(200);
    expect(result.products).toEqual([{ productId: "a", name: "A", units: 4, revenue: 400 }]);
  });

  it("no inventa margen cuando falta el costo", () => {
    const result = salesSummary([order("1", 0)], { "1": { a: 0 } }, {});
    expect(result).toMatchObject({ margin: 0, marginPercent: null, uncostedSales: 200 });
  });

  it("detecta baja rotación, sin contar productos nuevos, pausados o agotados", () => {
    const list = [
      product("a"), product("quieto"), product("nuevo", { createdAt: NOW - 3 * DAY }),
      product("pausado", { active: false }), product("agotado", { stock: 0 }),
    ];
    expect(slowMovers(list, [order("1", 2)], NOW).map((r) => [r.product.id, r.units])).toEqual([
      ["quieto", 0], ["a", 2],
    ]);
  });

  it("alerta de stock bajo, del más crítico al menos", () => {
    const list = [product("x", { stock: 9 }), product("y", { stock: 0 }), product("z")];
    expect(lowStock(list).map((p) => p.id)).toEqual(["y", "x"]);
  });

  it("alerta solo mayoristas habituales y activos con más de 15 días sin pedir", () => {
    const user = (id: string, status = "active") => ({ id, role: "wholesale", status }) as UserProfile;
    const history = (customerId: string, ages: number[]) =>
      ages.map((age) => order(`${customerId}-${age}`, age, { customerId }));
    const orders = [
      ...history("dormido", [20, 30, 40]),
      ...history("al-dia", [2, 30, 40]),
      ...history("ocasional", [50]),
      ...history("suspendido", [20, 30, 40]),
      ...history("justo", [15, 30, 40]),
    ];
    const users = [user("dormido"), user("al-dia"), user("ocasional"), user("suspendido", "suspended"), user("justo")];
    expect(inactiveWholesale(users, orders, NOW).map((r) => [r.user.id, r.days])).toEqual([["dormido", 20]]);
  });

  it("proyecta la reposición con la velocidad semanal", () => {
    // 56 unidades en 28 días = 14 por semana; con 10 en stock quedan 5 días.
    const orders = [order("1", 3, {}, 28), order("2", 20, {}, 28)];
    const [row] = replenishment([product("a", { stock: 10 })], orders, NOW);
    expect(row).toMatchObject({ weekly: 14, daysLeft: 5, suggested: 46 });
    expect(replenishment([product("a", { stock: 500 })], orders, NOW)).toEqual([]);
  });
});

describe("ajustes", () => {
  const form = toSettingsForm(seedSettings);

  it("el formulario conserva los ajustes", () => {
    expect(parseSettings(form)).toEqual({ settings: seedSettings });
  });

  it("convierte importes y porcentajes, y fija el nivel 1 en 0", () => {
    const result = parseSettings({
      ...form, shippingFee: "7,50", tierDiscounts: { ...form.tierDiscounts, 1: "9", 2: "7.5" },
    });
    expect("settings" in result && result.settings.shippingFee).toBe(750);
    expect("settings" in result && result.settings.tierDiscounts).toMatchObject({ 1: 0, 2: 7.5 });
  });

  it("rechaza valores inválidos", () => {
    const bad = [
      { businessName: " " },
      { shippingFee: "-1" },
      { tierDiscounts: { ...form.tierDiscounts, 3: "120" } },
      { tierDiscounts: { ...form.tierDiscounts, 3: "" } },
      { paymentMethods: { transfer: false, cash_on_delivery: false, card_on_delivery: false, external_gateway: false } },
      { currency: "JPY" },
      { whatsappTemplate: "" },
    ];
    for (const change of bad) expect(parseSettings({ ...form, ...change })).toHaveProperty("error");
  });
});
