/** Importador CSV: lectura y plan de cambios (sin escribir nada). */

import type { Category, Cents, Product } from "../types";
import { slugify } from "./categories";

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

export type ImportProduct = Omit<Product, "id" | "createdAt" | "updatedAt"> & { id?: string };

export interface ImportItem {
  line: number;
  type: "create" | "update";
  product: ImportProduct;
}

export interface ImportPlan {
  items: ImportItem[];
  errors: { line: number; message: string }[];
  /** Categorías del archivo que aún no existen; solo las usadas por filas válidas. */
  newCategories: Category[];
}

const YES = ["1", "si", "sí", "true", "activo"];
const NO = ["0", "no", "false", "oculto"];

export function planImport(
  rows: Record<string, string>[],
  { products, categories }: { products: readonly Product[]; categories: readonly Category[] },
): ImportPlan {
  const plan: ImportPlan = { items: [], errors: [], newCategories: [] };
  const key = (name: string, unit: string) => `${slugify(name)}|${slugify(unit)}`;
  const seen = new Set<string>();
  const matched = new Set<string>();
  const added = new Map<string, Category>();
  let lastOrder = Math.max(0, ...categories.map((c) => c.sortOrder));

  rows.forEach((row, index) => {
    if (Object.values(row).every((value) => !value)) return;
    const line = index + 2; // la línea 1 es la cabecera
    const fail = (message: string) => void plan.errors.push({ line, message });

    const name = row.nombre ?? "";
    if (!name) return fail("Falta el nombre.");
    const presentation = row.presentacion ?? "";
    const id = key(name, presentation);
    if (seen.has(id)) return fail(`"${name}" está repetido en el archivo.`);
    seen.add(id);

    // Se empareja por nombre y presentación; sin presentación, por un nombre único.
    const sameName = products.filter((p) => slugify(p.name) === slugify(name));
    const current =
      sameName.find((p) => key(p.name, p.unit) === id) ??
      (!presentation && sameName.length === 1 ? sameName[0] : undefined);
    if (!presentation && sameName.length > 1) return fail(`Hay varios "${name}": indica la presentacion.`);
    if (current && matched.has(current.id)) return fail(`Otra fila ya actualiza "${current.name}".`);

    const product: ImportProduct = current
      ? { ...current }
      : { name, categoryId: "", description: "", unit: presentation, basePrice: 0, imageUrls: [], active: true };
    if (row.descripcion) product.description = row.descripcion;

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

    if (row.precio) {
      const price: Cents | null = parseMoney(row.precio);
      if (price === null) return fail(`Precio no válido: "${row.precio}".`);
      product.basePrice = price;
    }
    if (row.foto) {
      if (!row.foto.startsWith("https://")) return fail("foto debe ser una URL https.");
      if (row.foto !== product.imageUrls[0]) delete product.transparentImageUrl;
      product.imageUrls = [row.foto, ...product.imageUrls.slice(1)];
    }
    if (row.activo) {
      const value = row.activo.toLowerCase();
      if (!YES.includes(value) && !NO.includes(value)) return fail("activo debe ser sí o no.");
      product.active = YES.includes(value);
    }

    if (!current && (!product.categoryId || !row.precio)) {
      return fail("Un producto nuevo necesita categoria y precio.");
    }

    if (current) matched.add(current.id);
    if (category && !categories.includes(category) && !added.has(category.id)) {
      added.set(category.id, category);
      plan.newCategories.push(category);
      lastOrder = category.sortOrder;
    }
    plan.items.push({ line, type: current ? "update" : "create", product });
  });

  return plan;
}
