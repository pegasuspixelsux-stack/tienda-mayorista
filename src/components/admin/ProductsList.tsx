"use client";

import Link from "next/link";
import { useState } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { PlusIcon, ScanIcon, UploadIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { formatMoney } from "@/lib/pricing";
import { searchProducts } from "@/lib/search";
import { useAdmin } from "./AdminProvider";

export function ProductsList() {
  const { products, settings, saveProduct } = useAdmin();
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const visible = text.trim() ? searchProducts(products, text, Infinity, { includePaused: true }) : products;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Productos</h1>
        <div className="flex gap-2">
          <Link href="/admin/productos/importar" className="btn-secondary"><UploadIcon size={18} />Importar CSV</Link>
          <Link href="/admin/productos/nuevo" className="btn-primary"><PlusIcon size={18} />Nuevo</Link>
        </div>
      </div>
      <div className="flex gap-2">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre, SKU o EAN-13"
          aria-label="Buscar productos" className="field min-w-0 flex-1" />
        <button type="button" className="btn-secondary" onClick={() => setScanning(true)}><ScanIcon size={18} />Escanear</button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <ul className="overflow-hidden rounded-card border border-hairline">
        {visible.map((product) => (
          <li key={product.id} className="flex items-center gap-3 border-b border-hairline px-3 py-2 last:border-0">
            <Link href={`/admin/productos/${product.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <ProductImage product={product} size={96} className="w-12 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{product.name}</span>
                <span className="block truncate text-xs text-muted tabular-nums">{product.sku} · {product.ean13}</span>
                <span className="block text-xs tabular-nums">
                  {formatMoney(product.basePrice, settings)} ·{" "}
                  <span className={product.stock <= product.minStock ? "font-semibold text-danger" : ""}>Stock {product.stock}</span>
                </span>
              </span>
            </Link>
            <label className="flex min-h-11 shrink-0 items-center gap-1.5 text-xs">
              <input type="checkbox" checked={product.active} className="size-5 accent-accent"
                onChange={(e) =>
                  saveProduct({ product: { ...product, active: e.target.checked }, initialStock: product.stock })
                    .then(() => setError(""))
                    .catch((cause: Error) => setError(cause.message))
                } />
              Activo
            </label>
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-muted">Sin resultados.</li>}
      </ul>
      {scanning && <BarcodeScanner onClose={() => setScanning(false)} onDetect={(code) => { setScanning(false); setText(code); }} />}
    </div>
  );
}
