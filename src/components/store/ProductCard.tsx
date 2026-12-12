"use client";

import Link from "next/link";
import { HeartIcon } from "@/components/Icons";
import type { Product } from "@/types";
import { Price, StockLabel } from "./Price";
import { ProductImage } from "./ProductImage";
import { QuantityControl } from "./QuantityControl";
import { useStore } from "./StoreProvider";

export function FavoriteButton({ product }: { product: Product }) {
  const { user, toggleFavorite } = useStore();
  if (!user) return null;
  const active = user.favoriteProductIds.includes(product.id);
  return (
    <button type="button" aria-pressed={active} aria-label={`Favorito: ${product.name}`}
      className={`btn-icon material ${active ? "text-danger" : "text-muted"}`}
      onClick={() => void toggleFavorite(product.id)}>
      <HeartIcon size={20} fill={active ? "currentColor" : "none"} />
    </button>
  );
}

/** "list": foto lateral en móvil (1 columna). "grid": foto arriba. */
export function ProductCard({ product, layout }: { product: Product; layout: "list" | "grid" }) {
  const list = layout === "list";
  return (
    <li className={`relative flex rounded-card border border-hairline bg-canvas p-2.5 ${list ? "gap-3 md:flex-col md:gap-2" : "flex-col gap-2"}`}>
      <Link href={`/producto/${product.id}`} className={list ? "w-[38%] shrink-0 self-start md:w-full" : ""}>
        <ProductImage product={product} />
      </Link>
      <div className="absolute top-3 left-3">
        <FavoriteButton product={product} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link href={`/producto/${product.id}`}>
          <h3 className={`line-clamp-2 font-medium leading-snug ${list ? "text-base" : "text-sm"}`}>{product.name}</h3>
          <p className="text-xs text-muted tabular-nums">
            {product.unit}
            {list && ` · ${product.sku}`}
          </p>
        </Link>
        <Price product={product} />
        <StockLabel product={product} />
        <div className="mt-auto">
          <QuantityControl product={product} />
        </div>
      </div>
    </li>
  );
}
