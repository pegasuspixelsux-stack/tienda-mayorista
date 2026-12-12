"use client";

/** Departamentos de la tienda: nombre, slug, portada, orden y visibilidad. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/CategoryIcon";
import { ChevronDownIcon, CloseIcon, EditIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import { moveCategory, slugify } from "@/lib/categories";
import { storeImage } from "@/lib/images";
import type { Category } from "@/types";
import { authFetch, useAdmin } from "./AdminProvider";

const message = (error: unknown) => (error instanceof Error ? error.message : "No se pudo guardar.");

export function CategoriesView() {
  const { categories, products, saveCategories, deleteCategory } = useAdmin();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [error, setError] = useState("");
  const run = (task: Promise<unknown>) => task.then(() => setError(""), (cause) => setError(message(cause)));

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Categorías</h1>
        <button type="button" className="btn-primary" onClick={() => setEditing("new")}><PlusIcon size={18} />Nueva categoría</button>
      </div>
      <p className="text-sm text-muted">Este es el orden del carrusel de la portada.</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <ul className="overflow-hidden rounded-card border border-hairline">
        {categories.map((category, index) => {
          const count = products.filter((p) => p.categoryId === category.id).length;
          return (
            <li key={category.id} aria-label={category.name} className="flex items-center gap-2 border-b border-hairline px-2 py-2 last:border-0">
              <div className="flex flex-col">
                {([-1, 1] as const).map((step) => (
                  <button key={step} type="button" className="flex h-6 w-8 items-center justify-center disabled:opacity-25"
                    aria-label={step < 0 ? `Subir ${category.name}` : `Bajar ${category.name}`}
                    disabled={index + step < 0 || index + step >= categories.length}
                    onClick={() => void run(saveCategories(moveCategory(categories, category.id, step)))}>
                    <ChevronDownIcon size={16} className={step < 0 ? "rotate-180" : ""} />
                  </button>
                ))}
              </div>
              <CategoryIcon category={category} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{category.name}</span>
                <span className="block truncate text-xs text-muted tabular-nums">/{category.slug} · {count} productos</span>
              </span>
              <label className="flex min-h-11 items-center gap-1.5 text-xs">
                <input type="checkbox" className="size-5 accent-accent" checked={category.active}
                  onChange={(e) => void run(saveCategories([{ ...category, active: e.target.checked }]))} />
                Visible
              </label>
              <button type="button" className="btn-icon" aria-label={`Editar ${category.name}`} onClick={() => setEditing(category)}><EditIcon size={18} /></button>
              <button type="button" className="btn-icon disabled:opacity-25" aria-label={`Eliminar ${category.name}`} disabled={count > 0}
                title={count > 0 ? "Tiene productos asociados" : undefined}
                onClick={() => confirm(`¿Eliminar ${category.name}?`) && void run(deleteCategory(category))}>
                <TrashIcon size={18} />
              </button>
            </li>
          );
        })}
      </ul>
      {editing && <CategoryDialog category={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CategoryDialog({ category, onClose }: { category?: Category; onClose: () => void }) {
  const { categories, saveCategories, isDemo } = useAdmin();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "box");
  const [imageUrl, setImageUrl] = useState(category?.imageUrl ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  async function upload(file: File) {
    setBusy(true);
    try {
      setImageUrl(await storeImage(file, `categoria-${slug || slugify(name) || "nueva"}`, { isDemo, authFetch }));
      setError("");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const finalSlug = slugify(slug || name);
    if (!name.trim() || !finalSlug) return setError("Escribe un nombre.");
    // El identificador no cambia al editar: los productos apuntan a él.
    const id = category?.id ?? finalSlug;
    if (categories.some((c) => c.id !== category?.id && (c.slug === finalSlug || c.id === id))) {
      return setError("Ya hay una categoría con ese slug.");
    }
    setBusy(true);
    try {
      await saveCategories([{
        ...category,
        id,
        name: name.trim(),
        slug: finalSlug,
        icon,
        imageUrl: imageUrl || undefined,
        sortOrder: category?.sortOrder ?? Math.max(0, ...categories.map((c) => c.sortOrder)) + 1,
        active: category?.active ?? true,
      }]);
      onClose();
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={category ? "Editar categoría" : "Nueva categoría"}
      className="sheet m-auto max-h-[90dvh] w-[min(28rem,calc(100%-1.5rem))] rounded-card bg-canvas p-4 text-ink shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{category ? "Editar categoría" : "Nueva categoría"}</h2>
        <button type="button" className="btn-icon" aria-label="Cerrar" onClick={onClose}><CloseIcon /></button>
      </div>
      <form onSubmit={submit} className="mt-2 space-y-3 text-sm font-medium">
        <label className="block">Nombre<input className="field mt-1 w-full" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block">Slug
          <input className="field mt-1 w-full" value={slug} placeholder={slugify(name)} onChange={(e) => setSlug(e.target.value)} />
        </label>
        <label className="block">Ícono
          <select className="field mt-1 w-full" value={icon} onChange={(e) => setIcon(e.target.value)}>
            {Object.entries(CATEGORY_ICONS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="block">Imagen de portada (sustituye al ícono)
          <input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
        </label>
        <div className="flex items-center gap-3">
          <CategoryIcon category={{ icon, imageUrl } as Category} size={40} />
          {imageUrl && <button type="button" className="btn-secondary" onClick={() => setImageUrl("")}>Quitar imagen</button>}
        </div>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? "Un momento…" : "Guardar"}</button>
      </form>
    </dialog>
  );
}
