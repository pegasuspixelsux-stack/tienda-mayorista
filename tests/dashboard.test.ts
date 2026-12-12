import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings, seedUsers } from "../src/data/catalog";
import { timeSeries } from "../src/lib/analytics";
import { moveCategory, slugify } from "../src/lib/categories";
import { filterOrders } from "../src/lib/orders-admin";
import { canAccess, homeFor, sectionsFor } from "../src/lib/permissions";
import { quoteOrder } from "../src/lib/pricing";
import { parseSettings, toSettingsForm } from "../src/lib/settings";
import { parseStaff, staffChangeError } from "../src/lib/staff";
import type { Order } from "../src/types";

describe("permisos del panel", () => {
  it("el preparador solo ve pedidos y el listado de productos", () => {
    expect(sectionsFor("picker").map((s) => s.id)).toEqual(["orders", "products"]);
    expect(canAccess("picker", "/admin/pedidos/x")).toBe(true);
    expect(canAccess("picker", "/admin/productos")).toBe(true);
    expect(canAccess("picker", "/admin/productos/nuevo")).toBe(false);
    expect(canAccess("picker", "/admin/niveles")).toBe(false);
  });
  it("catálogo no ve pedidos y el administrador ve las ocho", () => {
    expect(canAccess("catalog", "/admin")).toBe(false);
    expect(canAccess("catalog", "/admin/categorias")).toBe(true);
    expect(homeFor("catalog")).toBe("/admin/productos");
    expect(sectionsFor("admin")).toHaveLength(8);
    expect(canAccess("admin", "/admin/otra")).toBe(false);
  });
});

describe("usuarios internos", () => {
  const input = { id: "admin", displayName: "A", email: "admin@demo.example", role: "admin", status: "active" };
  it("valida rol, correo y contraseña", () => {
    expect(parseStaff(input)).not.toBeNull();
    expect(parseStaff({ ...input, role: "retail" })).toBeNull();
    expect(parseStaff({ ...input, password: "corta" })).toBeNull();
  });
  it("protege la propia cuenta, el último admin y las cuentas de clientes", () => {
    const demoted = parseStaff({ ...input, role: "picker" })!;
    expect(staffChangeError(demoted, seedUsers, "admin")).toMatch(/propios/);
    expect(staffChangeError(demoted, seedUsers, "otro")).toMatch(/al menos un administrador/);
    expect(staffChangeError(parseStaff({ ...input, id: "cliente-ana", email: "x@y.es" })!, seedUsers, "admin")).toMatch(/cliente/);
    expect(staffChangeError(parseStaff(input)!, seedUsers, "admin")).toBeNull();
  });
});

describe("categorías", () => {
  it("genera slug y reordena solo lo que cambia", () => {
    expect(slugify(" Lácteos y Huevos ")).toBe("lacteos-y-huevos");
    expect(moveCategory(seedCategories, "despensa", -1).map((c) => [c.id, c.sortOrder])).toEqual([
      ["despensa", 1], ["bebidas", 2],
    ]);
    expect(moveCategory(seedCategories, "bebidas", -1)).toEqual([]);
  });
  it("un producto de una categoría oculta no se puede pedir", () => {
    const quote = quoteOrder({
      items: [{ productId: "beb-001", quantity: 1 }], products: seedProducts, settings: seedSettings, customer: null,
      categories: seedCategories.map((c) => (c.id === "bebidas" ? { ...c, active: false } : c)),
    });
    expect(quote.issues).toContainEqual({ code: "unavailable", productId: "beb-001" });
  });
});

describe("pedidos, gráficas y ajustes", () => {
  it("busca por número o cliente", () => {
    const orders = [{ number: "P-1001", customerName: "Minimarket El Sol", createdAt: 1 }, { number: "P-1002", customerName: "Ana", createdAt: 2 }] as Order[];
    expect(filterOrders(orders, { search: "1002" })).toEqual([orders[1]]);
    expect(filterOrders(orders, { search: "el sol" })).toEqual([orders[0]]);
  });
  it("agrupa ventas por día, semana y mes, sin cancelados", () => {
    const now = new Date(2026, 11, 12, 12).getTime();
    const order = (d: Date, subtotal: number, status = "delivered") =>
      ({ createdAt: d.getTime(), status, totals: { subtotal } }) as Order;
    const orders = [order(new Date(2026, 11, 12, 9), 100), order(new Date(2026, 11, 5), 50), order(new Date(2026, 10, 3), 70), order(new Date(2026, 11, 12), 999, "cancelled")];
    const days = timeSeries(orders, "day", now);
    expect(days).toHaveLength(14);
    expect(days.at(-1)!.value).toBe(100);
    expect(timeSeries(orders, "week", now).slice(-2).map((b) => b.value)).toEqual([50, 100]);
    expect(timeSeries(orders, "month", now).slice(-2).map((b) => b.value)).toEqual([70, 150]);
  });
  it("guarda el modo mantenimiento y el número de alertas", () => {
    const result = parseSettings({ ...toSettingsForm(seedSettings), maintenance: true, alertsPhone: "+15550001111" });
    expect("settings" in result && result.settings).toMatchObject({ maintenance: true, alertsPhone: "+15550001111" });
    expect(parseSettings({ ...toSettingsForm(seedSettings), alertsPhone: "abc" })).toHaveProperty("error");
  });
});
