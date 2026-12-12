export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Mueve un elemento una posición y devuelve los que cambian de `sortOrder`. */
export function moveCategory<T extends { id: string; sortOrder: number }>(
  sorted: readonly T[],
  id: string,
  step: -1 | 1,
): T[] {
  const from = sorted.findIndex((c) => c.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= sorted.length) return [];
  const next = [...sorted];
  [next[from], next[to]] = [next[to], next[from]];
  return next
    .map((c, i) => ({ ...c, sortOrder: i + 1 }))
    .filter((c) => sorted.find((o) => o.id === c.id)!.sortOrder !== c.sortOrder);
}
