"use client";

import Link from "next/link";
import { Price, StockLabel } from "@/components/store/Price";
import { ProductImage } from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts, bestSellers } from "@/lib/home";
import { AddButton, carousel } from "./shared";

export function DealStrip() {
  const { products, priceOf, tier } = useStore();
  const deals = bestDiscounts(products, priceOf);
  // Sin descuentos en este nivel no se anuncian "ofertas": se destacan los más pedidos.
  const items = (deals.length ? deals : bestSellers(products).filter((p) => p.stock > 0)).slice(0, 12);
  if (items.length === 0) return null;

  return (
    <section>
      <h2 className="text-lg font-semibold">{deals.length ? `Ofertas destacadas · Nivel ${tier}` : "Destacados de hoy"}</h2>
      <ul className={`${carousel} -mx-4 mt-2 scroll-px-4 px-4`}>
        {items.map((product) => (
          <li key={product.id} className="flex w-[155px] shrink-0 snap-start flex-col md:w-48">
            <div className="relative">
              <Link href={`/producto/${product.id}`} aria-label={product.name}>
                <ProductImage product={product} size={400} />
              </Link>
              <AddButton product={product} className="absolute right-1.5 bottom-1.5" />
            </div>
            <Link href={`/producto/${product.id}`} className="mt-1.5">
              <Price product={product} />
              <p className="line-clamp-2 text-sm leading-snug">{product.name}</p>
              <StockLabel product={product} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
