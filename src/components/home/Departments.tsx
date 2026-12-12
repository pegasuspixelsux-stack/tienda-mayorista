"use client";

import Link from "next/link";
import { useStore } from "@/components/store/StoreProvider";
import { Thumbs } from "./shared";

export function Departments() {
  const { categories, products } = useStore();
  const departments = categories
    .filter((c) => c.active)
    .map((category) => ({ category, items: products.filter((p) => p.categoryId === category.id) }))
    .filter((d) => d.items.length > 0);

  return (
    <section className="-mx-4 bg-surface px-3 py-4 md:mx-0 md:rounded-2xl md:px-4">
      <h2 className="px-1 text-lg font-semibold">Explora por departamento</h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {departments.map(({ category, items }) => (
          <div key={category.id} className="flex min-w-0 flex-col rounded-2xl bg-canvas p-2.5">
            <h3 className="mb-2 truncate text-sm font-semibold">{category.name}</h3>
            <Thumbs products={items} />
            <Link href={`/categorias/${category.slug}`} className="mt-auto flex min-h-11 items-center text-sm font-medium text-accent">
              Ver todo →
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
