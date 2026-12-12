/** Importador CSV: lectura y plan de cambios (sin escribir nada). */

import { PRICE_TIERS } from "../types";
import type { Category, Cents, Product, TierOverride } from "../types";
import { slugify } from "./categories";
import { validateEAN13 } from "./ean13";

/** Excel suele guardar en Windows-1252: sin esto las tildes llegan rotas. */
export function decodeCsv(bytes: BufferSource): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Devuelve una fila por registro, con las cabeceras en minúsculas. */
export function parseCsv(text: string): Record<string, string>[] {
  const source = text.replace(/^﻿/, "");
  const header = source.split(/\r?\n/, 1)[0];
  const delimiter = header.split(";").length > header.split(",").length ? ";" : ",";

  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') field += source[++i];
      else quoted = false;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === delimiter) {
      record.push(field);
      field = "";
    } else if (char === "\n") {
      records.push([...record, field]);
      record = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (field !== "" || record.length > 0) records.push([...record, field]);

  const [keys = [], ...rows] = records;
  const all = rows.map((row) =>
    Object.fromEntries(keys.map((key, i) => [key.trim().toLowerCase(), (row[i] ?? "").trim()])),
  );
  // Las líneas vacías intermedias se conservan para numerar bien las filas.
  while (all.length > 0 && Object.values(all[all.length - 1]).every((v) => !v)) all.pop();
  return all;
}

/** "1.234,56" o "$1,234.56" a centavos. null si es inválido o ambiguo. */
export function parseMoney(text: string): Cents | null {
  let value = text.replace(/[\s$]/g, "");
  if (!/^\d[\d.,]*$/.test(value)) return null;

  const decimal = value.match(/[.,](\d{1,2})$/);
  const integer = decimal ? value.slice(0, -decimal[0].length) : value;
  // Separadores de miles: grupos de 3 y distintos del decimal. Sin decimales,
  // "1,250" podría ser 1.25 o 1250: se rechaza.
  if (/[.,]/.test(integer)) {
    if (!decimal) return null;
    const thousands = decimal[0][0] === "." ? "," : "\\.";
    if (!new RegExp(`^\\d{1,3}(${thousands}\\d{3})+$`).test(integer)) return null;
  }
  value = integer.replace(/[.,]/g, "");
  return Number(value) * 100 + Number((decimal?.[1] ?? "").padEnd(2, "0"));
}

export type ImportProduct = Omit<Product, "id" | "ean13" | "createdAt" | "updatedAt"> & {
  id?: string;
  /** Vacío en productos nuevos sin código: se genera uno interno al guardar. */
  ean13: string;
};

export interface ImportItem {
  line: number;
  type: "create" | "update";
  product: ImportProduct;
  cost?: Cents;
}

export interface ImportPlan {
  items: ImportItem[];
  errors: { line: number; message: string }[];
  /** Categorías del archivo que aún no existen; solo las usadas por filas válidas. */
  newCategories: Category[];
}

const YES = ["1", "si", "sí", "true", "activo"];
const NO = ["0", "no", "false", "pausado"];

export function planImport(
  rows: Record<string, string>[],
  { products, categories }: { products: readonly Product[]; categories: readonly Category[] },
): ImportPlan {
  const plan: ImportPlan = { items: [], errors: [], newCategories: [] };
  const bySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
  const byEan = new Map(products.map((p) => [p.ean13, p]));
  /** EAN → SKU que lo tendrá al terminar. */
  const eanOwner = new Map(products.map((p) => [p.ean13, p.sku.toUpperCase()]));
  const seen = new Set<string>();
  const matched = new Set<string>();
  const added = new Map<string, Category>();
  let lastOrder = Math.max(0, ...categories.map((c) => c.sortOrder));

  rows.forEach((row, index) => {
    if (Object.values(row).every((value) => !value)) return;
    const line = index + 2; // la línea 1 es la cabecera
    const fail = (message: string) => void plan.errors.push({ line, message });

    const sku = (row.sku ?? "").toUpperCase();
    if (!sku) return fail("Falta el SKU.");
    if (seen.has(sku)) return fail(`SKU ${sku} repetido en el archivo.`);
    seen.add(sku);

    if (row.ean13 && !validateEAN13(row.ean13)) return fail(`EAN-13 no válido: "${row.ean13}".`);
    // Se empareja por SKU y, si no existe, por código de barras.
    const current = bySku.get(sku) ?? (row.ean13 ? byEan.get(row.ean13) : undefined);
    if (row.ean13) {
      const owner = eanOwner.get(row.ean13);
      if (owner && owner !== sku && owner !== current?.sku.toUpperCase()) {
        return fail(`El EAN-13 ${row.ean13} ya lo usa ${owner}.`);
      }
      if (owner && owner !== sku && seen.has(owner)) return fail(`El EAN-13 ${row.ean13} ya lo usa ${owner}.`);
    }
    if (current) {
      if (matched.has(current.id)) return fail(`Otra fila ya actualiza "${current.name}".`);
    }
    const product: ImportProduct = current
      ? { ...current, sku }
      : {
          sku,
          ean13: "",
          name: "",
          categoryId: "",
          description: "",
          unit: "Unidad",
          stock: 0,
          minStock: 0,
          basePrice: 0,
          imageUrls: [],
          active: true,
        };

    if (row.nombre || row.name) product.name = row.nombre || row.name;
    if (row.descripcion) product.description = row.descripcion;
    if (row.unidad) product.unit = row.unidad;
    if (row.marca) product.brand = row.marca;
    if (row.presentacion) product.quantity = row.presentacion;

    let category: Category | undefined;
    if (row.categoria) {
      const slug = slugify(row.categoria);
      if (!slug) return fail(`Categoría no válida: "${row.categoria}".`);
      category =
        categories.find((c) => c.id === slug || c.slug === slug || slugify(c.name) === slug) ??
        added.get(slug) ??
        { id: slug, slug, name: row.categoria, sortOrder: lastOrder + 1, active: true };
      product.categoryId = category.id;
    }

    for (const [column, key] of [["stock", "stock"], ["stock_minimo", "minStock"]] as const) {
      if (!row[column]) continue;
      if (!/^\d+$/.test(row[column])) return fail(`${column} debe ser un entero positivo.`);
      product[key] = Number(row[column]);
    }

    if (row.precio) {
      const price = parseMoney(row.precio);
      if (price === null) return fail(`Precio no válido: "${row.precio}".`);
      product.basePrice = price;
    }
    let cost: Cents | undefined;
    if (row.costo) {
      const parsed = parseMoney(row.costo);
      if (parsed === null) return fail(`Costo no válido: "${row.costo}".`);
      cost = parsed;
    }

    const overrides: Partial<Record<number, TierOverride>> = { ...product.tierOverrides };
    for (const tier of PRICE_TIERS) {
      const text = row[`nivel${tier}`];
      if (!text) continue;
      // "10%" es un descuento; "85" es el precio final de ese nivel.
      if (text.endsWith("%")) {
        const percent = Number(text.slice(0, -1).trim().replace(",", "."));
        if (!(percent >= 0 && percent <= 100)) return fail(`nivel${tier}: el descuento debe estar entre 0% y 100%.`);
        overrides[tier] = { type: "percent", value: percent };
      } else {
        const price = parseMoney(text);
        if (price === null) return fail(`nivel${tier}: precio no válido "${text}".`);
        overrides[tier] = { type: "price", value: price };
      }
    }
    if (Object.keys(overrides).length > 0) product.tierOverrides = overrides;

    if (row.ean13) product.ean13 = row.ean13;

    if (row.imagen) {
      if (!row.imagen.startsWith("https://")) return fail("imagen debe ser una URL https.");
      product.imageUrls = [row.imagen, ...product.imageUrls.slice(1)];
    }

    if (row.activo) {
      const value = row.activo.toLowerCase();
      if (!YES.includes(value) && !NO.includes(value)) return fail("activo debe ser sí o no.");
      product.active = YES.includes(value);
    }

    if (!current && (!product.name || !product.categoryId || !row.precio)) {
      return fail("Un producto nuevo necesita nombre, categoria y precio.");
    }

    if (product.ean13) eanOwner.set(product.ean13, sku);
    if (current) matched.add(current.id);
    if (category && !categories.includes(category) && !added.has(category.id)) {
      added.set(category.id, category);
      plan.newCategories.push(category);
      lastOrder = category.sortOrder;
    }
    plan.items.push({ line, type: current ? "update" : "create", product, cost });
  });

  return plan;
}
