"use client";

import { CategoryIcon } from "@/components/CategoryIcon";
import { CategoriesIcon, TagIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { carousel } from "./shared";

/** "all", "offers" o el id de una categoría. Filtra sin cambiar de página. */
export type HomeFilter = string;

export function CategoryPills({ value, onChange }: { value: HomeFilter; onChange: (next: HomeFilter) => void }) {
  const { categories } = useStore();
  const pills = [
    { id: "all", name: "Todos", icon: <CategoriesIcon size={18} /> },
    { id: "offers", name: "Ofertas", icon: <TagIcon size={18} /> },
    ...categories.filter((c) => c.active && c.slug !== "ofertas").map((c) => ({ id: c.id, name: c.name, icon: <CategoryIcon category={c} /> })),
  ];
  return (
    <div role="group" aria-label="Filtrar por categoría" className={`${carousel} -mx-4 scroll-px-4 gap-2 px-4`}>
      {pills.map(({ id, name, icon }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className="chip snap-start gap-1.5 aria-pressed:bg-ink aria-pressed:text-white">
          {icon}
          {name}
        </button>
      ))}
    </div>
  );
}
