"use client";

import Link from "next/link";
import { AddButton } from "@/components/home/shared";
import { HeartIcon } from "@/components/Icons";
import type { Product } from "@/types";
import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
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

/** Foto arriba; abajo, datos a la izquierda y "+" a la derecha. Toda la tarjeta abre la ficha. */
export function ProductCard({ product }: { product: Product }) {
  return (
    <li className="relative flex flex-col gap-2 rounded-card border border-hairline bg-canvas p-2.5">
      {/* "multiply": el blanco propio de la foto deja ver el degradado. */}
      <ProductImage product={product} className="isolate bg-[radial-gradient(circle_at_bottom_right,#c4e2ff,#f7fbff_75%)] [&_img]:mix-blend-multiply" />
      <div className="absolute top-3 left-3 z-10">
        <FavoriteButton product={product} />
      </div>
      <div className="flex flex-1 items-end justify-between gap-2">
        <div className="min-w-0 self-start">
          {/* El enlace se estira sobre toda la tarjeta; los botones quedan por encima. */}
          <Link href={`/producto/${product.id}`} className="after:absolute after:inset-0 after:rounded-card">
            <h3 className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</h3>
          </Link>
          <p className="text-xs text-muted">{product.unit}</p>
          <div className="mt-1">
            <Price product={product} />
          </div>
        </div>
        <AddButton product={product} className="relative z-10 shrink-0 rounded-full" />
      </div>
    </li>
  );
}
