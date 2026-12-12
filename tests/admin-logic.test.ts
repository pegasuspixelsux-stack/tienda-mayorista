import { describe, expect, it, vi } from "vitest";
import { seedCategories, seedProducts } from "../src/data/catalog";
import { parseCsv, parseMoney, planImport } from "../src/lib/csv";
import { parseCustomer } from "../src/lib/customer-request";
import { isAllowedImageUrl, lookupProductByEAN13 } from "../src/lib/eanLookup";
import { filterOrders, stockEffect, whatsappUrl } from "../src/lib/orders-admin";
import type { Order, StoreSettings } from "../src/types";

const context = { products: seedProducts, categories: seedCategories };

describe("stockEffect", () => {
  it("devuelve el stock al cancelar y lo vuelve a descontar al reactivar", () => {
    expect(stockEffect("pending", "cancelled")).toBe(1);
    expect(stockEffect("cancelled", "preparing")).toBe(-1);
    expect(stockEffect("pending", "delivered")).toBe(0);
    expect(stockEffect("cancelled", "cancelled")).toBe(0);
  });
});

const order = (patch: Partial<Order>): Order => ({
  id: "o",
  number: "P-1",
  customerId: "u",
  customerName: "Rosa",
  customerPhone: "+15550100021",
  customerType: "wholesale",
  priceTier: 2,
  status: "pending",
  lines: [],
  totals: { listSubtotal: 1000, savings: 50, subtotal: 950, shipping: 100, total: 1050 },
  paymentMethod: "transfer",
  deliveryAddress: "",
  notes: "",
  createdAt: new Date(2026, 11, 10, 23, 30).getTime(),
  updatedAt: 0,
  ...patch,
});

describe("filterOrders", () => {
  const orders = [order({ id: "a" }), order({ id: "b", status: "delivered", customerType: "retail" })];
  it("combina estado, tipo y fechas (inclusive)", () => {
    expect(filterOrders(orders, { status: "delivered" }).map((o) => o.id)).toEqual(["b"]);
    expect(filterOrders(orders, { customerType: "wholesale" }).map((o) => o.id)).toEqual(["a"]);
    expect(filterOrders(orders, { from: "2026-12-10", to: "2026-12-10" })).toHaveLength(2);
    expect(filterOrders(orders, { from: "2026-12-11" })).toHaveLength(0);
  });
});

describe("whatsappUrl", () => {
  const settings = {
    currency: "USD",
    locale: "en-US",
    whatsappTemplate: "Hola {cliente}, {pedido}: {total} ({estado})",
  } as StoreSettings;
  it("rellena la plantilla y usa solo dígitos", () => {
    expect(whatsappUrl(order({}), settings)).toBe(
      `https://wa.me/15550100021?text=${encodeURIComponent("Hola Rosa, P-1: $10.50 (Pendiente)")}`,
    );
  });
  it("sin teléfono no hay enlace", () => {
    expect(whatsappUrl(order({ customerPhone: undefined }), settings)).toBeNull();
  });
});

describe("parseCsv", () => {
  it("admite BOM, comillas, saltos de línea y punto y coma", () => {
    expect(parseCsv('﻿SKU;Nombre\r\nA1;"Caja ""grande""\nazul"\r\n\r\n')).toEqual([
      { sku: "A1", nombre: 'Caja "grande"\nazul' },
    ]);
    expect(parseCsv("sku,precio\nA1,\"1,5\"")).toEqual([{ sku: "A1", precio: "1,5" }]);
  });
});

describe("parseMoney", () => {
  it.each([
    ["12.50", 1250],
    ["12,5", 1250],
    ["$1,234.56", 123456],
    ["1.234,56", 123456],
    ["7", 700],
  ])("%s -> %i", (text, cents) => expect(parseMoney(text)).toBe(cents));

  it.each(["", "abc", "-3", "1,250", "1.250", "1.2.3"])("rechaza %j", (text) => {
    expect(parseMoney(text)).toBeNull();
  });
});

describe("planImport", () => {
  const plan = (csv: string) => planImport(parseCsv(csv), context);

  it("actualiza solo las columnas presentes", () => {
    const { items, errors } = plan("sku,precio,stock\nbeb-001,8.00,\nBEB-002,,5");
    expect(errors).toEqual([]);
    expect(items[0]).toMatchObject({ type: "update", product: { basePrice: 800, stock: 180 } });
    expect(items[1]).toMatchObject({ type: "update", product: { basePrice: 1280, stock: 5 } });
  });

  it("crea productos con categoría por nombre, costo y niveles", () => {
    const { items, errors } = plan(
      "sku,nombre,categoria,precio,costo,nivel3,ean13\nNEW-1,Té,Bebidas,3.50,2,12%,4006381333931",
    );
    expect(errors).toEqual([]);
    expect(items[0]).toMatchObject({
      type: "create",
      cost: 200,
      product: {
        sku: "NEW-1",
        categoryId: "bebidas",
        ean13: "4006381333931",
        stock: 0,
        tierOverrides: { 3: { type: "percent", value: 12 } },
      },
    });
  });

  it("informa el número de línea de cada error", () => {
    const { items, errors } = plan(
      [
        "sku,nombre,categoria,precio,stock,ean13",
        ",x,bebidas,1,1,",
        "N1,x,nada,1,1,",
        "N2,x,bebidas,1,-1,",
        "N3,x,bebidas,1,1,2E+12",
        `N4,x,bebidas,1,1,${seedProducts[0].ean13}`,
        "N5,x,bebidas,1,1,",
        "n5,x,bebidas,1,1,",
      ].join("\n"),
    );
    expect(errors.map((e) => e.line)).toEqual([2, 4, 5, 8]);
    // N1 crea su categoría y N4 actualiza por EAN el producto existente.
    expect(items.map((i) => i.type)).toEqual(["create", "update", "create"]);
  });
});

describe("lookupProductByEAN13", () => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const product = {
    product_name: "Choco",
    product_name_es: "Crema de cacao",
    brands: "Marca",
    quantity: "400 g",
    image_url: "https://images.openfoodfacts.org/a.jpg",
    categories_tags: ["en:sweet-spreads", "en:x"],
  };

  it("usa la caché sin llamar a APIs externas", async () => {
    const fetcher = vi.fn();
    const cached = { name: "Guardado", source: "catalog" as const };
    const result = await lookupProductByEAN13("4006381333931", {
      cache: { get: async () => cached, set: async () => {} },
      fetcher,
    });
    expect(result).toBe(cached);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("normaliza Open Food Facts y guarda en caché", async () => {
    const set = vi.fn(async () => {});
    const fetcher = vi.fn(async () => reply({ status: 1, product }));
    const result = await lookupProductByEAN13("4006381333931", {
      cache: { get: async () => null, set },
      fetcher,
    });
    expect(result).toEqual({
      name: "Crema de cacao",
      brand: "Marca",
      quantity: "400 g",
      imageUrl: "https://images.openfoodfacts.org/a.jpg",
      categorySuggested: "Sweet spreads",
      source: "openfoodfacts",
    });
    expect(set).toHaveBeenCalledOnce();
  });

  it("recurre a Open Products Facts si no existe en el primero", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(reply({ status: 0 }, 404))
      .mockResolvedValueOnce(reply({ status: 1, product: { product_name: "Escoba" } }));
    const result = await lookupProductByEAN13("4006381333931", { fetcher });
    expect(result).toEqual({ name: "Escoba", source: "openproductsfacts" });
    expect(fetcher.mock.calls[1][0]).toContain("world.openproductsfacts.org");
    expect(fetcher.mock.calls[1][1].headers["User-Agent"]).toBe("PegasusPixelsCatalog/1.0");
  });

  it("no consulta códigos inválidos ni internos", async () => {
    const fetcher = vi.fn();
    expect(await lookupProductByEAN13("123", { fetcher })).toBeNull();
    expect(await lookupProductByEAN13(seedProducts[0].ean13, { fetcher })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("un fallo del servicio no se confunde con 'no encontrado'", async () => {
    const fetcher = vi.fn(async () => reply({}, 503));
    await expect(lookupProductByEAN13("4006381333931", { fetcher })).rejects.toThrow();
  });
});

describe("isAllowedImageUrl", () => {
  it("solo admite https en los dominios de imágenes", () => {
    expect(isAllowedImageUrl("https://images.openfoodfacts.org/a.jpg")).toBe(true);
    expect(isAllowedImageUrl("https://images.openproductsfacts.org/a.jpg")).toBe(true);
    for (const url of [
      "http://images.openfoodfacts.org/a.jpg",
      "https://images.openfoodfacts.org.evil.com/a.jpg",
      "https://user@images.openfoodfacts.org:444/a.jpg",
      "https://127.0.0.1/a.jpg",
      "no-es-url",
    ]) {
      expect(isAllowedImageUrl(url)).toBe(false);
    }
  });
});

describe("parseCustomer", () => {
  const valid = {
    displayName: "Rosa",
    businessName: "La Esquina",
    phone: "+15550100099",
    email: "",
    address: "",
    role: "wholesale",
    priceTier: 3,
    paymentTerms: "net_15",
    creditLimit: 1000,
    status: "active",
    pin: "4821",
  };
  it("acepta un alta mayorista con PIN", () => {
    expect(parseCustomer(valid)).toMatchObject({ priceTier: 3, pin: "4821" });
  });
  it.each([
    { ...valid, pin: undefined },
    { ...valid, pin: "12" },
    { ...valid, phone: "555" },
    { ...valid, role: "admin" },
    { ...valid, priceTier: 6 },
    { ...valid, creditLimit: -1 },
    { ...valid, displayName: " " },
    { ...valid, id: "a/b" },
  ])("rechaza %#", (body) => expect(parseCustomer(body)).toBeNull());

  it("al editar, el PIN es opcional", () => {
    expect(parseCustomer({ ...valid, id: "u1", pin: "" })?.pin).toBeUndefined();
  });
});
