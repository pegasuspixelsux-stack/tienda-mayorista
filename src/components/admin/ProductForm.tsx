"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";
import { ChevronLeftIcon, TrashIcon, UploadIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { parseMoney } from "@/lib/csv";
import { storeImage } from "@/lib/images";
import type { Product } from "@/types";
import { authFetch, useAdmin } from "./AdminProvider";
import { CutoutButton } from "./CutoutButton";

export function NewProduct() {
  // Next conserva la página oculta: el alta empieza en blanco cada vez.
  const [attempt, setAttempt] = useState(0);
  useLayoutEffect(() => () => setAttempt((n) => n + 1), []);
  return <ProductForm key={attempt} />;
}

export function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const product = useAdmin().products.find((p) => p.id === id);
  if (!product) return <p className="text-muted">El producto no existe.</p>;
  return <ProductForm key={product.id} product={product} />;
}

function ProductForm({ product }: { product?: Product }) {
  const admin = useAdmin();
  const router = useRouter();
  const [draft, setDraft] = useState({
    name: product?.name ?? "",
    categoryId: product?.categoryId ?? "",
    unit: product?.unit ?? "",
    description: product?.description ?? "",
    price: product ? (product.basePrice / 100).toFixed(2) : "",
  });
  const [active, setActive] = useState(product?.active ?? true);
  const [images, setImages] = useState(product?.imageUrls ?? []);
  // El PNG sin fondo solo vale para la foto principal de la que salió.
  const [cutout, setCutout] = useState({ source: product?.imageUrls[0], url: product?.transparentImageUrl });
  const transparent = cutout.source === images[0] ? cutout.url : undefined;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const bind = (key: keyof typeof draft) => ({
    value: draft[key],
    onChange: (e: { target: { value: string } }) => setDraft((d) => ({ ...d, [key]: e.target.value })),
  });

  async function run(label: string, task: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await task();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Algo salió mal.");
    } finally {
      setBusy("");
    }
  }

  const upload = (file: File | undefined) =>
    file &&
    run("Subiendo…", async () => {
      const url = await storeImage(file, draft.name || "producto", { isDemo: admin.isDemo, authFetch });
      setImages((list) => [url, ...list]);
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    void run("Guardando…", async () => {
      const price = parseMoney(draft.price);
      if (price === null) throw new Error("Precio no válido.");
      if (!draft.categoryId) throw new Error("Elige una categoría.");
      await admin.saveProduct({
        product: {
          id: product?.id,
          name: draft.name.trim(),
          categoryId: draft.categoryId,
          unit: draft.unit.trim(),
          description: draft.description.trim(),
          basePrice: price,
          imageUrls: images,
          ...(transparent && { transparentImageUrl: transparent }),
          active,
        },
      });
      router.push("/admin/productos");
    });
  }

  return (
    <div className="max-w-2xl">
      <Link href="/admin/productos" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent">
        <ChevronLeftIcon size={16} />Productos
      </Link>
      <h1 className="text-2xl font-semibold">{product ? "Editar producto" : "Nuevo producto"}</h1>

      <form onSubmit={submit} className="mt-3 space-y-4 text-sm font-medium">
        <label className="block">Nombre
          <input required maxLength={120} className="field mt-1 w-full" {...bind("name")} />
        </label>
        <label className="block">Categoría
          <select required className="field mt-1 w-full" {...bind("categoryId")}>
            <option value="" disabled>Elige una</option>
            {admin.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block">Presentación
          <input required maxLength={60} placeholder="Caja x 12, 500 ml…" className="field mt-1 w-full" {...bind("unit")} />
        </label>
        <label className="block">Descripción
          <textarea rows={3} maxLength={1000} className="field mt-1 w-full py-2" {...bind("description")} />
        </label>
        <label className="block">Precio público (Nivel 1)
          <input required inputMode="decimal" className="field mt-1 w-full tabular-nums" {...bind("price")} />
        </label>

        <fieldset>
          <legend>Foto</legend>
          <ul className="mt-2 flex flex-wrap gap-2">
            {images.map((url) => (
              <li key={url} className="relative w-20">
                <ProductImage product={{ name: draft.name, imageUrls: [url] }} size={200} />
                <button type="button" aria-label="Quitar foto" className="btn-icon material absolute -top-2 -right-2"
                  onClick={() => setImages(images.filter((u) => u !== url))}><TrashIcon size={16} /></button>
              </li>
            ))}
            <li>
              <label className="flex size-20 cursor-pointer flex-col items-center justify-center rounded-xl bg-surface text-xs text-muted">
                <UploadIcon />Subir
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </li>
          </ul>
          <div className="mt-2">
            <CutoutButton key={images[0] ?? ""} name={draft.name} sourceUrl={images[0]} done={Boolean(transparent)}
              onDone={(url) => setCutout({ source: images[0], url })} />
          </div>
        </fieldset>

        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-accent" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Activo (visible en la tienda)
        </label>

        {error && <p role="alert" className="text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={busy !== ""}>{busy || "Guardar producto"}</button>
          {product && (
            <button type="button" className="btn-secondary text-danger" disabled={busy !== ""}
              onClick={() => {
                if (!window.confirm(`¿Eliminar "${product.name}"? Los pedidos anteriores se conservan.`)) return;
                void run("Eliminando…", async () => { await admin.deleteProduct(product); router.push("/admin/productos"); });
              }}>Eliminar</button>
          )}
        </div>
      </form>
    </div>
  );
}
