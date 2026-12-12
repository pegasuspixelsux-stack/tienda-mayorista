"use client";

import { BoxIcon, CategoriesIcon, TagIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { carousel } from "./shared";

/** "all", "offers" o el id de una categoría. Filtra sin cambiar de página. */
export type HomeFilter = string;

export function CategoryPills({ value, onChange }: { value: HomeFilter; onChange: (next: HomeFilter) => void }) {
  const { categories } = useStore();
  const pills = [
    { id: "all", name: "Todos", Icon: CategoriesIcon },
    { id: "offers", name: "Ofertas", Icon: TagIcon },
    ...categories.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name, Icon: BoxIcon })),
  ];
  return (
    <div role="group" aria-label="Filtrar por categoría" className={`${carousel} -mx-4 scroll-px-4 gap-2 px-4`}>
      {pills.map(({ id, name, Icon }) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className="chip snap-start gap-1.5 aria-pressed:bg-ink aria-pressed:text-white">
          <Icon size={18} />
          {name}
        </button>
      ))}
    </div>
  );
}
