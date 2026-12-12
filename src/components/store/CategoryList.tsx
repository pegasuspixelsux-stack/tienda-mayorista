"use client";

import Link from "next/link";
import { ChevronRightIcon } from "@/components/Icons";
import { useStore } from "./StoreProvider";

export function CategoryList() {
  const { categories, products } = useStore();
  return (
    <ul className="overflow-hidden rounded-card bg-surface">
      {categories.filter((c) => c.active).map((category) => (
        <li key={category.id} className="border-b border-hairline last:border-0">
          <Link href={`/categorias/${category.slug}`} className="flex min-h-14 items-center gap-3 px-4">
            <span className="flex-1 font-medium">{category.name}</span>
            <span className="text-sm text-muted tabular-nums">{products.filter((p) => p.categoryId === category.id).length}</span>
            <ChevronRightIcon size={18} className="text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
