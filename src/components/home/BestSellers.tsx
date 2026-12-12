"use client";

import Link from "next/link";
import { Price, StockLabel } from "@/components/store/Price";
import { ProductImage } from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { bestSellers, topCategory } from "@/lib/home";
import { AddButton, carousel } from "./shared";

export function BestSellers() {
  const { products, categories, orders, user } = useStore();
  // "Tu rubro": la categoría que más compra el cliente; sin historial, el total.
  const bought = new Set(user ? orders.flatMap((o) => o.lines.map((l) => l.categoryId)) : []);
  const mine = bought.size
    ? topCategory(
        products.map((p) => ({
          ...p,
          salesCount: orders.flatMap((o) => o.lines).reduce((sum, l) => sum + (l.productId === p.id ? l.quantity : 0), 0),
        })),
        categories,
      )
    : undefined;
  const items = bestSellers(products, mine?.id).slice(0, 10);
  if (items.length === 0) return null;

  return (
    <section id="mas-vendidos" className="scroll-mt-28 -mx-4 bg-surface px-4 py-4 md:mx-0 md:rounded-2xl">
      <h2 className="text-lg font-semibold">{mine ? `Más vendidos en tu rubro: ${mine.name}` : "Más vendidos"}</h2>
      <ol className={`${carousel} -mx-4 mt-3 scroll-px-4 px-4`}>
        {items.map((product, index) => (
          <li key={product.id} className="relative flex w-40 shrink-0 snap-start flex-col rounded-2xl bg-canvas p-2.5">
            <span className="absolute top-3.5 left-3.5 z-10 rounded-lg bg-ink px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums">#{index + 1}</span>
            <Link href={`/producto/${product.id}`}>
              <ProductImage product={product} size={300} />
              <p className="mt-1.5 line-clamp-2 min-h-10 text-sm leading-snug">{product.name}</p>
              <Price product={product} />
            </Link>
            <div className="mt-1 flex items-center justify-between gap-1">
              <StockLabel product={product} />
              <AddButton product={product} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
