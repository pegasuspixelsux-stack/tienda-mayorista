"use client";

import Link from "next/link";
import { GridViewIcon, ListViewIcon } from "@/components/Icons";
import { searchProducts } from "@/lib/search";
import { useStored } from "@/lib/storage";
import { ProductCard } from "./ProductCard";
import { useStore } from "./StoreProvider";
import type { Product } from "@/types";

function CategoryChips({ active }: { active?: string }) {
  const { categories } = useStore();
  const chips = [
    { href: "/", slug: undefined as string | undefined, name: "Todo" },
    ...categories.filter((c) => c.active).map((c) => ({ href: `/categorias/${c.slug}`, slug: c.slug, name: c.name })),
  ];
  return (
    <nav aria-label="Categorías" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
      {chips.map((chip) => (
        <Link key={chip.href} href={chip.href} aria-current={chip.slug === active ? "page" : undefined}
          className="chip aria-[current=page]:bg-ink aria-[current=page]:text-white">
          {chip.name}
        </Link>
      ))}
    </nav>
  );
}

/** Cuadrícula de productos con selector de 1 o 2 columnas en móvil. */
export function ProductGrid({ title, products }: { title: string; products: Product[] }) {
  const [columns, setColumns] = useStored<1 | 2>("catalog-columns", 2);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">
          {title} <span className="text-sm font-normal text-muted tabular-nums">({products.length})</span>
        </h2>
        <div role="group" aria-label="Vista del catálogo" className="flex rounded-full bg-surface p-0.5 md:hidden">
          {([1, 2] as const).map((value) => (
            <button key={value} type="button" aria-pressed={columns === value}
              aria-label={value === 1 ? "Una columna" : "Dos columnas"}
              className="btn-icon aria-pressed:bg-canvas aria-pressed:shadow-card"
              onClick={() => setColumns(value)}>
              {value === 1 ? <ListViewIcon size={20} /> : <GridViewIcon size={20} />}
            </button>
          ))}
        </div>
      </div>
      <ul className={`grid gap-2.5 md:grid-cols-3 lg:grid-cols-4 ${columns === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} layout={columns === 1 ? "list" : "grid"} />
        ))}
      </ul>
    </section>
  );
}

export function CatalogView({ categorySlug, search = "" }: { categorySlug?: string; search?: string }) {
  const { products, categories, status } = useStore();
  const category = categories.find((c) => c.slug === categorySlug);

  if (status === "loading") return <p className="py-10 text-center text-muted">Cargando catálogo…</p>;
  if (status === "error") {
    return <p role="alert" className="py-10 text-center text-danger">No se pudo cargar el catálogo. Recarga la página.</p>;
  }

  let visible = search ? searchProducts(products, search) : products;
  if (categorySlug) visible = visible.filter((p) => p.categoryId === category?.id);
  const title = search ? `Resultados para “${search}”` : (category?.name ?? "Catálogo");

  return (
    <div className="space-y-4">
      {!search && <CategoryChips active={categorySlug} />}
      <ProductGrid title={title} products={visible} />
      {visible.length === 0 && (
        <div className="py-10 text-center">
          <p className="text-muted">No encontramos productos.</p>
          <Link href="/" className="btn-secondary mt-3">Ver todo el catálogo</Link>
        </div>
      )}
    </div>
  );
}
