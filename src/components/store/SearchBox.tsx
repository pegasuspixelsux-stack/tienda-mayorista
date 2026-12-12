"use client";

/** Buscador predictivo. Un lector USB/Bluetooth escribe el EAN y pulsa Enter. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { PlusIcon, ScanIcon, SearchIcon } from "@/components/Icons";
import { validateEAN13 } from "@/lib/ean13";
import { formatMoney } from "@/lib/pricing";
import { searchProducts } from "@/lib/search";
import { ProductImage } from "./ProductImage";
import { useStore } from "./StoreProvider";

export function SearchBox() {
  const { products, priceOf, settings, quantityOf, setQuantity } = useStore();
  const router = useRouter();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const results = searchProducts(products, text, 6);

  function reset() {
    setText("");
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  function submit(value: string) {
    const query = value.trim();
    if (!query) return;
    const exact = validateEAN13(query) && products.find((p) => p.ean13 === query);
    router.push(exact ? `/producto/${exact.id}` : `/?q=${encodeURIComponent(query)}`);
    reset();
  }

  return (
    <div
      className="relative min-w-0 flex-1"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
        className="flex items-center rounded-xl bg-surface pl-3 focus-within:ring-2 focus-within:ring-accent"
      >
        <SearchIcon size={18} className="shrink-0 text-muted" />
        <input
          type="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar o escanear"
          aria-label="Buscar productos por nombre, SKU o código de barras"
          enterKeyHint="search"
          autoComplete="off"
          className="min-h-11 w-full min-w-0 bg-transparent px-2 text-base outline-none"
        />
        <button type="button" className="btn-icon text-muted" aria-label="Escanear con la cámara" onClick={() => setScanning(true)}>
          <ScanIcon size={22} />
        </button>
      </form>

      {open && text.trim() && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-card border border-hairline bg-canvas shadow-card">
          {results.length === 0 ? (
            <p className="p-4 text-sm text-muted">Sin coincidencias.</p>
          ) : (
            <ul>
              {results.map((product) => (
                <li key={product.id} className="flex items-center gap-2 border-b border-hairline p-2 last:border-0">
                  <Link href={`/producto/${product.id}`} onClick={reset} className="flex min-w-0 flex-1 items-center gap-3">
                    <ProductImage product={product} size={96} className="w-11 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{product.name}</span>
                      <span className="block text-xs text-muted tabular-nums">
                        {formatMoney(priceOf(product).unitPrice, settings)} · {product.sku}
                      </span>
                    </span>
                  </Link>
                  {quantityOf(product.id) > 0 && (
                    <span className="text-xs font-semibold text-success tabular-nums">×{quantityOf(product.id)}</span>
                  )}
                  <button
                    type="button"
                    className="btn-icon bg-accent text-white"
                    aria-label={`Agregar ${product.name}`}
                    disabled={quantityOf(product.id) >= product.stock}
                    onClick={() => setQuantity(product.id, quantityOf(product.id) + 1)}
                  >
                    <PlusIcon size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {scanning && (
        <BarcodeScanner
          onClose={() => setScanning(false)}
          onDetect={(code) => {
            setScanning(false);
            submit(code);
          }}
        />
      )}
    </div>
  );
}
