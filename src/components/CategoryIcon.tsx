/** Portada de una categoría: su imagen o uno de los íconos disponibles. */
import { BagIcon, BoxIcon, DropIcon, HeartIcon, LeafIcon, SparkIcon, TagIcon } from "@/components/Icons";
import type { Category } from "@/types";

export const CATEGORY_ICONS = {
  box: { label: "Caja", Icon: BoxIcon },
  drop: { label: "Gota", Icon: DropIcon },
  bag: { label: "Bolsa", Icon: BagIcon },
  spark: { label: "Brillo", Icon: SparkIcon },
  leaf: { label: "Hoja", Icon: LeafIcon },
  heart: { label: "Corazón", Icon: HeartIcon },
  tag: { label: "Etiqueta", Icon: TagIcon },
};

export function CategoryIcon({ category, size = 18 }: { category: Category; size?: number }) {
  if (category.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={category.imageUrl} alt="" width={size} height={size} className="shrink-0 rounded-md object-cover" style={{ width: size, height: size }} />;
  }
  const { Icon } = CATEGORY_ICONS[category.icon as keyof typeof CATEGORY_ICONS] ?? CATEGORY_ICONS.box;
  return <Icon size={size} />;
}
