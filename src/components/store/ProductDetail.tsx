"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeftIcon } from "@/components/Icons";
import { Price } from "./Price";
import { FavoriteButton } from "./ProductCard";
import { ProductImage } from "./ProductImage";
import { QuantityControl } from "./QuantityControl";
import { useStore } from "./StoreProvider";

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { products, categories, status } = useStore();
  const product = products.find((p) => p.id === id);

  if (status === "loading") return <p className="py-10 text-center text-muted">Cargando…</p>;
  if (!product) {
    return (
      <div className="py-10 text-center">
        <p className="text-muted">Este producto no está disponible.</p>
        <Link href="/" className="btn-secondary mt-3">Ver el catálogo</Link>
      </div>
    );
  }
  const category = categories.find((c) => c.id === product.categoryId);

  return (
    <article>
      {category && (
        <Link href={`/categorias/${category.slug}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-accent">
          <ChevronLeftIcon size={16} />
          {category.name}
        </Link>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="relative">
          <ProductImage product={product} size={1000} />
          <div className="absolute top-2 right-2"><FavoriteButton product={product} /></div>
        </div>
        <div className="space-y-3">
          <div>
            <h1 className="text-2xl font-semibold">{product.name}</h1>
            <p className="text-sm text-muted">{product.unit}</p>
          </div>
          <Price product={product} large />
          <QuantityControl product={product} />
          <p className="text-sm leading-relaxed">{product.description}</p>
        </div>
      </div>
    </article>
  );
}
