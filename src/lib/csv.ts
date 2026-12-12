/** Importador CSV: lectura y plan de cambios (sin escribir nada). */

import { PRICE_TIERS } from "../types";
import type { Category, Cents, Product, TierOverride } from "../types";
import { validateEAN13 } from "./ean13";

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
  return rows
    .filter((row) => row.some((value) => value.trim()))
    .map((row) =>
      Object.fromEntries(keys.map((key, i) => [key.trim().toLowerCase(), (row[i] ?? "").trim()])),
    );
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
}

const YES = ["1", "si", "sí", "true", "activo"];
const NO = ["0", "no", "false", "pausado"];

export function planImport(
  rows: Record<string, string>[],
  { products, categories }: { products: readonly Product[]; categories: readonly Category[] },
): ImportPlan {
  const plan: ImportPlan = { items: [], errors: [] };
  const bySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
  const eanOwner = new Map(products.map((p) => [p.ean13, p.sku.toUpperCase()]));
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const line = index + 2; // la línea 1 es la cabecera
    const fail = (message: string) => void plan.errors.push({ line, message });

    const sku = (row.sku ?? "").toUpperCase();
    if (!sku) return fail("Falta el SKU.");
    if (seen.has(sku)) return fail(`SKU ${sku} repetido en el archivo.`);
    seen.add(sku);

    const current = bySku.get(sku);
    const product: ImportProduct = current
      ? { ...current }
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

    if (row.categoria) {
      const wanted = row.categoria.toLowerCase();
      const category = categories.find(
        (c) => c.id === wanted || c.slug === wanted || c.name.toLowerCase() === wanted,
      );
      if (!category) return fail(`La categoría "${row.categoria}" no existe.`);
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
      const percent = Number(text.replace("%", "").replace(",", "."));
      if (!(percent >= 0 && percent <= 100)) return fail(`nivel${tier} debe estar entre 0 y 100.`);
      overrides[tier] = { type: "percent", value: percent };
    }
    if (Object.keys(overrides).length > 0) product.tierOverrides = overrides;

    if (row.ean13) {
      if (!validateEAN13(row.ean13)) return fail(`EAN-13 no válido: "${row.ean13}".`);
      const owner = eanOwner.get(row.ean13);
      if (owner && owner !== sku) return fail(`El EAN-13 ${row.ean13} ya lo usa ${owner}.`);
      product.ean13 = row.ean13;
    }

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
    plan.items.push({ line, type: current ? "update" : "create", product, cost });
  });

  return plan;
}
