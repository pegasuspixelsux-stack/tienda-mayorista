"use client";

import Link from "next/link";
import { useState } from "react";
import { PlusIcon, UploadIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { formatMoney } from "@/lib/pricing";
import { searchProducts } from "@/lib/search";
import { useAdmin } from "./AdminProvider";

export function ProductsList() {
  const { products, categories, settings, saveProduct } = useAdmin();
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const found = text.trim() ? searchProducts(products, text, Infinity, { includePaused: true }) : products;
  const visible = category ? found.filter((p) => p.categoryId === category) : found;
  const run = (task: Promise<unknown>) => task.then(() => setError(""), (cause: Error) => setError(cause.message));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Catálogo de Productos</h1>
        <div className="flex gap-2">
          <Link href="/admin/productos/importar" className="btn-secondary"><UploadIcon size={18} />Importar CSV</Link>
          <Link href="/admin/productos/nuevo" className="btn-primary"><PlusIcon size={18} />Nuevo</Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre o presentación"
          aria-label="Buscar productos" className="field min-w-0 flex-1" />
        <select className="field" aria-label="Filtrar por categoría" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-sm text-muted tabular-nums">{visible.length} productos</p>
      <ul className="overflow-hidden rounded-card border border-hairline">
        {visible.map((product) => (
          <li key={product.id} aria-label={product.name} className="flex items-center gap-3 border-b border-hairline px-3 py-2 last:border-0">
            <Link href={`/admin/productos/${product.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <ProductImage product={product} size={96} className="w-12 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="block truncate text-xs text-muted tabular-nums">
                  {product.unit} · {formatMoney(product.basePrice, settings)}
                </span>
              </span>
            </Link>
            <label className="flex min-h-11 shrink-0 items-center gap-1.5 text-xs">
              <input type="checkbox" role="switch" checked={product.active} className="size-5 accent-accent"
                onChange={(e) => void run(saveProduct({ product: { ...product, active: e.target.checked } }))} />
              {product.active ? "Activo" : "Oculto"}
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-muted">Sin resultados.</li>}
      </ul>
    </div>
  );
}
