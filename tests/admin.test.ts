import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts, seedSettings, seedUsers } from "../src/data/catalog";
import { moveCategory, slugify } from "../src/lib/categories";
import { decodeCsv, parseCsv, parseMoney, planImport } from "../src/lib/csv";
import { parseCustomer } from "../src/lib/customer-request";
import { canAccess, homeFor, sectionsFor } from "../src/lib/permissions";
import { toProduct } from "../src/lib/products";
import { searchProducts } from "../src/lib/search";
import { parseSettings, toSettingsForm } from "../src/lib/settings";
import { parseStaff, staffChangeError } from "../src/lib/staff";
import { parseWholesaleRequest } from "../src/lib/wholesale-request";

const catalog = { products: seedProducts, categories: seedCategories };
const plan = (text: string) => planImport(parseCsv(text), catalog);

describe("permisos", () => {
  it("el panel tiene siete secciones y cada rol ve las suyas", () => {
    expect(sectionsFor("admin")).toHaveLength(7);
    expect(sectionsFor("picker").map((s) => s.id)).toEqual(["orders"]);
    expect(homeFor("catalog")).toBe("/admin/productos");
    expect(canAccess("catalog", "/admin")).toBe(false);
    expect(canAccess("admin", "/admin/inteligencia")).toBe(false);
  });
  it("protege la propia cuenta del panel", () => {
    const input = { id: "admin", displayName: "A", email: "admin@demo.example", role: "picker", status: "active" };
    expect(staffChangeError(parseStaff(input)!, seedUsers, "admin")).toMatch(/propios/);
  });
});

describe("importador CSV", () => {
  it("crea productos y categorías nuevas", () => {
    const result = plan("nombre,categoria,presentacion,precio,activo\nQueso,Frescos,500 g,\"3,50\",si");
    expect(result.errors).toEqual([]);
    expect(result.newCategories.map((c) => c.name)).toEqual(["Frescos"]);
    expect(result.items[0]).toMatchObject({ type: "create", product: { name: "Queso", unit: "500 g", basePrice: 350, active: true } });
  });
  it("actualiza por nombre y presentación sin borrar lo demás", () => {
    const target = seedProducts[0];
    const result = plan(`nombre;precio\n${target.name};9,90`);
    expect(result.items[0]).toMatchObject({ type: "update", product: { id: target.id, basePrice: 990, unit: target.unit } });
  });
  it("rechaza filas incompletas, repetidas o con URL insegura", () => {
    expect(plan("nombre,precio\nNuevo,1").errors).toHaveLength(1);
    expect(plan("nombre,categoria,precio,foto\nA,bebidas,1,http://x").errors).toHaveLength(1);
    expect(plan("nombre,categoria,precio\nA,bebidas,1\nA,bebidas,2").errors).toHaveLength(1);
  });
  it("lee Windows-1252 e importes con separadores", () => {
    expect(decodeCsv(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe("café");
    expect(parseMoney("$1,234.56")).toBe(123456);
    expect(parseMoney("1,250")).toBeNull();
  });
});

describe("catálogo", () => {
  it("busca sin acentos y omite los ocultos", () => {
    expect(searchProducts(seedProducts, "CAFE molido")).toHaveLength(1);
    expect(searchProducts([{ ...seedProducts[0], active: false }], "agua")).toEqual([]);
  });
  it("ignora los campos de inventario antiguos", () => {
    const product = toProduct({ ...seedProducts[0], unit: "Unidad", quantity: "200 g", sku: "X", stock: 0, ean13: "1" });
    expect(product.unit).toBe("200 g");
    expect(Object.keys(product)).not.toContain("stock");
  });
  it("reordena categorías", () => {
    expect(slugify(" Lácteos y Huevos ")).toBe("lacteos-y-huevos");
    expect(moveCategory(seedCategories, "bebidas", -1)).toEqual([]);
  });
});

describe("mayoristas y ajustes", () => {
  const request = { businessName: "La Loma", contactName: "Ana", phone: "+59899123456", address: "Ruta 5" };
  it("la solicitud exige lo esencial; RUT y notas son opcionales", () => {
    expect(parseWholesaleRequest(request)).toEqual(request);
    expect(parseWholesaleRequest({ ...request, taxId: "21 123", notes: "" })).toEqual({ ...request, taxId: "21 123" });
    expect(parseWholesaleRequest({ ...request, address: "" })).toBeNull();
  });
  it("un alta necesita teléfono y PIN de 4 dígitos", () => {
    const input = { displayName: "Ana", businessName: "", phone: "+59899123456", address: "", priceTier: 2, status: "active", pin: "4821" };
    expect(parseCustomer(input)).not.toBeNull();
    expect(parseCustomer({ ...input, pin: undefined })).toBeNull();
    expect(parseCustomer({ ...input, pin: "12345" })).toBeNull();
  });
  it("guarda datos de cobro y valida el WhatsApp", () => {
    const form = toSettingsForm(seedSettings);
    const result = parseSettings({ ...form, bankDetails: "Banco X", mercadoPago: "tienda.mp", phone: "+598 99 123 456" });
    expect("settings" in result && result.settings).toMatchObject({ bankDetails: "Banco X", mercadoPago: "tienda.mp", phone: "+59899123456" });
    expect(parseSettings({ ...form, phone: "099123456" })).toHaveProperty("error");
  });
});
