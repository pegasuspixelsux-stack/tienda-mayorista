"use client";

import Link from "next/link";
import { PlusIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { formatMoney } from "@/lib/pricing";
import type { Product } from "@/types";

export const carousel = "scrollbar-none flex snap-x gap-3 overflow-x-auto overscroll-x-contain";

/** Botón "+" de agregado instantáneo, con las unidades que ya hay en el carrito. */
export function AddButton({ product, className = "" }: { product: Product; className?: string }) {
  const { quantityOf, setQuantity } = useStore();
  const quantity = quantityOf(product.id);
  return (
    <button
      type="button"
      className={`btn-icon bg-accent text-sm font-semibold text-white tabular-nums shadow-card ${className}`}
      aria-label={`Agregar ${product.name}${quantity ? `, ${quantity} en carrito` : ""}`}
      onClick={() => setQuantity(product.id, quantity + 1)}
    >
      {quantity > 0 ? quantity : <PlusIcon size={20} />}
    </button>
  );
}

/** Miniaturas 2x2 con precio según el nivel. */
export function Thumbs({ products }: { products: Product[] }) {
  const { priceOf, settings } = useStore();
  return (
    <ul className="grid grid-cols-2 gap-2">
      {products.slice(0, 4).map((product) => (
        <li key={product.id} className="min-w-0">
          <Link href={`/producto/${product.id}`} className="block">
            <ProductImage product={product} size={200} />
            <span className="mt-0.5 block truncate text-[11px] text-muted">{product.name}</span>
            <span className="block text-xs font-semibold tabular-nums">{formatMoney(priceOf(product).unitPrice, settings)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-surface motion-reduce:animate-none ${className}`} />;
}

export function HomeSkeleton() {
  return (
    <div role="status" aria-label="Cargando productos" data-grid className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
      {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72" />)}
    </div>
  );
}
