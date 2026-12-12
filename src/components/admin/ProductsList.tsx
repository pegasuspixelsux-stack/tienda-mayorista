"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { PlusIcon, ScanIcon, UploadIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { canEditCatalog, isStaffRole } from "@/lib/permissions";
import { formatMoney } from "@/lib/pricing";
import { searchProducts } from "@/lib/search";
import { useAdmin } from "./AdminProvider";
import { SeedInventory } from "./SeedInventory";
import type { Product } from "@/types";

export function ProductsList() {
  const { products, categories, settings, saveProduct, setStock } = useAdmin();
  const { user } = useStore();
  const editable = isStaffRole(user?.role) && canEditCatalog(user.role);
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const found = text.trim() ? searchProducts(products, text, Infinity, { includePaused: true }) : products;
  const visible = category ? found.filter((p) => p.categoryId === category) : found;
  const run = (task: Promise<unknown>) => task.then(() => setError(""), (cause: Error) => setError(cause.message));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Productos</h1>
        {editable && (
          <div className="flex gap-2">
            <Link href="/admin/productos/importar" className="btn-secondary"><UploadIcon size={18} />Importar CSV</Link>
            <Link href="/admin/productos/nuevo" className="btn-primary"><PlusIcon size={18} />Nuevo</Link>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre, SKU o EAN-13"
          aria-label="Buscar productos" className="field min-w-0 flex-1" />
        <button type="button" className="btn-secondary" onClick={() => setScanning(true)}><ScanIcon size={18} />Escanear</button>
      </div>
      <select className="field" aria-label="Filtrar por categoría" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Todas las categorías</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <SeedInventory />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <ul className="overflow-hidden rounded-card border border-hairline">
        {visible.map((product) => (
          <li key={product.id} aria-label={product.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-hairline px-3 py-2 last:border-0">
            <Summary product={product} editable={editable}>
              <ProductImage product={product} size={96} className="w-12 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="block truncate text-xs text-muted tabular-nums">{product.sku} · {product.ean13}</span>
                <span className="block text-xs tabular-nums">
                  {formatMoney(product.basePrice, settings)} ·{" "}
                  <span className={product.stock <= product.minStock ? "font-semibold text-danger" : ""}>Stock {product.stock}</span>
                </span>
              </span>
            </Summary>
            {editable && (
              <div className="ml-auto flex items-center gap-3">
                {/* La clave reinicia el campo si el stock cambia por un pedido. */}
                <StockField key={product.stock} product={product} onSave={(stock) => void run(setStock(product, stock))} />
                <label className="flex min-h-11 shrink-0 items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={product.active} className="size-5 accent-accent"
                    onChange={(e) => void run(saveProduct({ product: { ...product, active: e.target.checked }, initialStock: product.stock }))} />
                  Activo
                </label>
              </div>
            )}
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-muted">Sin resultados.</li>}
      </ul>
      {scanning && <BarcodeScanner onClose={() => setScanning(false)} onDetect={(code) => { setScanning(false); setText(code); }} />}
    </div>
  );
}

function Summary({ product, editable, children }: { product: Product; editable: boolean; children: ReactNode }) {
  const style = "flex min-w-48 flex-1 items-center gap-3";
  return editable ? <Link href={`/admin/productos/${product.id}`} className={style}>{children}</Link> : <div className={style}>{children}</div>;
}

/** Ajuste rápido: se guarda al pulsar Enter o salir del campo. */
function StockField({ product, onSave }: { product: Product; onSave: (stock: number) => void }) {
  const [value, setValue] = useState(String(product.stock));
  return (
    <form onSubmit={(e) => { e.preventDefault(); (e.currentTarget.elements[0] as HTMLInputElement).blur(); }}>
      <input className="field w-20 text-center tabular-nums" inputMode="numeric" aria-label={`Stock de ${product.name}`} value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
        onBlur={() => (value && Number(value) !== product.stock ? onSave(Number(value)) : setValue(String(product.stock)))} />
    </form>
  );
}
