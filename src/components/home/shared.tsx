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
      disabled={quantity >= product.stock}
      onClick={() => setQuantity(product.id, quantity + 1)}
    >
      {quantity > 0 ? quantity : <PlusIcon size={20} />}
    </button>
  );
}

/** Miniaturas 2x2 con precio según el nivel. `quickAdd` agrega al tocar la foto. */
export function Thumbs({ products, quickAdd = false }: { products: Product[]; quickAdd?: boolean }) {
  const { priceOf, settings, quantityOf, setQuantity } = useStore();
  return (
    <ul className="grid grid-cols-2 gap-2">
      {products.slice(0, 4).map((product) => {
        const content = (
          <>
            <ProductImage product={product} size={200} />
            <span className="mt-0.5 block truncate text-[11px] text-muted">{product.name}</span>
            <span className="block text-xs font-semibold tabular-nums">{formatMoney(priceOf(product).unitPrice, settings)}</span>
          </>
        );
        const quantity = quantityOf(product.id);
        return (
          <li key={product.id} className="relative min-w-0">
            {quickAdd ? (
              <button type="button" className="block w-full text-left" aria-label={`Agregar ${product.name}`}
                disabled={quantity >= product.stock} onClick={() => setQuantity(product.id, quantity + 1)}>
                {content}
                {quantity > 0 && (
                  <span className="absolute top-1 right-1 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] leading-5 font-semibold text-white">{quantity}</span>
                )}
              </button>
            ) : (
              <Link href={`/producto/${product.id}`} className="block">{content}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-surface motion-reduce:animate-none ${className}`} />;
}

export function HomeSkeleton() {
  return (
    <div role="status" aria-label="Cargando portada" className="space-y-4">
      <div className="flex gap-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-11 w-24 rounded-full" />)}</div>
      <Skeleton className="aspect-[16/9] w-full md:aspect-auto md:h-[340px]" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-56" />)}</div>
    </div>
  );
}
