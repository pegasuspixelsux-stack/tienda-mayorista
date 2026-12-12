import { describe, expect, it } from "vitest";
import { seedCategories, seedProducts } from "../src/data/catalog";
import { decodeCsv, parseCsv, planImport } from "../src/lib/csv";

const context = { products: seedProducts, categories: seedCategories };
const HEADER =
  "sku,ean13,nombre,categoria,unidad,marca,presentacion,precio,costo,stock,stock_minimo,nivel2,nivel3,nivel4,nivel5,imagen,activo";
const BANANA = "FRU-001,2001000000012,Banana Ecuador,Frescos,kg,Fresco,Por Kg,89,55,240,40,85,80,76,71,,true";
const plan = (...rows: string[]) => planImport(parseCsv([HEADER, ...rows].join("\n")), context);

describe("importador con la plantilla completa", () => {
  it("acepta la fila de ejemplo y crea la categoría que falta", () => {
    const { items, errors, newCategories } = plan(BANANA);
    expect(errors).toEqual([]);
    expect(newCategories).toMatchObject([{ id: "frescos", slug: "frescos", name: "Frescos", active: true }]);
    expect(items[0]).toMatchObject({
      type: "create",
      cost: 5500,
      product: { categoryId: "frescos", basePrice: 8900, stock: 240, minStock: 40, imageUrls: [], active: true },
    });
  });

  it("lee los niveles sin % como precio final y con % como descuento", () => {
    expect(plan(BANANA).items[0].product.tierOverrides).toEqual({
      2: { type: "price", value: 8500 },
      3: { type: "price", value: 8000 },
      4: { type: "price", value: 7600 },
      5: { type: "price", value: 7100 },
    });
    const percent = plan(BANANA.replace(",85,", ",5%,")).items[0].product.tierOverrides;
    expect(percent?.[2]).toEqual({ type: "percent", value: 5 });
    expect(plan(BANANA.replace(",85,", ",120%,")).errors[0].message).toContain("nivel2");
  });

  it("crea cada categoría una sola vez, con o sin tildes, y ninguna si la fila falla", () => {
    const rows = plan(
      BANANA.replace("Frescos", "Aromáticas"),
      BANANA.replace("FRU-001", "FRU-002").replace("2001000000012", "").replace("Frescos", "aromaticas"),
      BANANA.replace("FRU-001", "FRU-003").replace("2001000000012", "123").replace("Frescos", "Verduras"),
    );
    expect(rows.newCategories.map((c) => c.name)).toEqual(["Aromáticas"]);
    expect(rows.items.map((i) => i.product.categoryId)).toEqual(["aromaticas", "aromaticas"]);
    expect(rows.errors).toEqual([{ line: 4, message: 'EAN-13 no válido: "123".' }]);
  });

  it("actualiza por EAN cuando el SKU no coincide", () => {
    const [first, second] = seedProducts;
    const { items } = plan(`NUEVO-1,${first.ean13},,,,,,10,,,,,,,,,si`);
    expect(items[0]).toMatchObject({ type: "update", product: { id: first.id, sku: "NUEVO-1", basePrice: 1000 } });
    expect(plan(`${second.sku},${first.ean13},,,,,,10,,,,,,,,,1`).errors[0].message).toContain(first.sku);
  });

  it("rechaza EAN repetido en el archivo y numera las filas aunque haya líneas vacías", () => {
    const { errors } = plan(BANANA, "", BANANA.replace("FRU-001", "FRU-002"));
    expect(errors).toEqual([{ line: 4, message: "El EAN-13 2001000000012 ya lo usa FRU-001." }]);
  });

  it("lee archivos de Excel que no vienen en UTF-8", () => {
    expect(decodeCsv(new TextEncoder().encode("Aromáticas"))).toBe("Aromáticas");
    expect(decodeCsv(Uint8Array.from([0x41, 0x72, 0x6f, 0x6d, 0xe1]))).toBe("Aromá");
  });
});
