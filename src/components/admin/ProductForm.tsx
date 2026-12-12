"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { BarcodeEAN13 } from "@/components/BarcodeEAN13";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { ChevronLeftIcon, ScanIcon, TrashIcon, UploadIcon } from "@/components/Icons";
import { ProductImage } from "@/components/store/ProductImage";
import { parseMoney } from "@/lib/csv";
import { validateEAN13 } from "@/lib/ean13";
import type { LookupResult } from "@/lib/eanLookup";
import { storeImage } from "@/lib/images";
import { formatMoney, priceProduct } from "@/lib/pricing";
import { PRICE_TIERS, type Product, type TierOverride } from "@/types";
import { authFetch, useAdmin } from "./AdminProvider";
import { copyExternalImage, fetchByEan } from "./enrich";

const SOURCE_LABELS = {
  catalog: "Datos de tu catálogo",
  openfoodfacts: "Foto verificada vía Open Food Facts",
  openproductsfacts: "Foto verificada vía Open Products Facts",
};

const amount = (cents?: number) => (cents === undefined ? "" : (cents / 100).toFixed(2));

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

type Draft = Record<
  "ean13" | "name" | "brand" | "quantity" | "sku" | "categoryId" | "unit" | "description" | "stock" | "minStock" | "price" | "cost",
  string
>;
type TierDraft = { mode: "" | TierOverride["type"]; value: string };

function ProductForm({ product }: { product?: Product }) {
  const admin = useAdmin();
  const router = useRouter();
  // Se fija al abrir, para saber si el usuario cambió el stock.
  const [initialStock] = useState(product?.stock);
  const [draft, setDraft] = useState<Draft>({
    ean13: product?.ean13 ?? "",
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    quantity: product?.quantity ?? "",
    sku: product?.sku ?? "",
    categoryId: product?.categoryId ?? "",
    unit: product?.unit ?? "Unidad",
    description: product?.description ?? "",
    stock: String(product?.stock ?? 0),
    minStock: String(product?.minStock ?? 0),
    price: amount(product?.basePrice),
    cost: amount(product ? admin.costs[product.id] : undefined),
  });
  const [tiers, setTiers] = useState<TierDraft[]>(() =>
    PRICE_TIERS.map((tier) => {
      const o = product?.tierOverrides?.[tier];
      return { mode: o?.type ?? "", value: !o ? "" : o.type === "price" ? amount(o.value) : String(o.value) };
    }),
  );
  const [active, setActive] = useState(product?.active ?? true);
  const [images, setImages] = useState(product?.imageUrls ?? []);
  const [found, setFound] = useState<LookupResult | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [lookupNote, setLookupNote] = useState("");
  const [scanning, setScanning] = useState(false);
  const lastLookup = useRef(product?.ean13 ?? "");

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const bind = (key: keyof Draft) => ({ value: draft[key], onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }) });
  const validEan = validateEAN13(draft.ean13);
  const price = parseMoney(draft.price);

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

  /** Rellena solo los campos vacíos; la foto se añade si aún no hay. */
  const lookup = (ean13: string) =>
    run("Buscando…", async () => {
      lastLookup.current = ean13;
      setFound(null);
      setLookupNote("");
      const own = admin.products.find((p) => p.ean13 === ean13 && p.id !== product?.id);
      if (own) return setLookupNote(`Este código ya es de "${own.name}".`);
      const result = await fetchByEan(ean13);
      if (!result) return setLookupNote("Sin datos para este código. Completa el formulario a mano.");
      setFound(result);
      setDraft((d) => ({
        ...d,
        name: d.name || result.name,
        brand: d.brand || (result.brand ?? ""),
        quantity: d.quantity || (result.quantity ?? ""),
      }));
      if (result.imageUrl && images.length === 0) {
        setBusy("Copiando la foto…");
        const url = await copyExternalImage(result.imageUrl, draft.sku || ean13, admin.isDemo);
        setImages([url]);
      }
    });

  function changeEan(value: string) {
    const ean13 = value.replace(/\D/g, "").slice(0, 13);
    set({ ean13 });
    setLookupNote("");
    if (validateEAN13(ean13) && ean13 !== lastLookup.current && !ean13.startsWith("2")) void lookup(ean13);
  }

  const upload = (file: File | undefined) =>
    file &&
    run("Subiendo…", async () => {
      const url = await storeImage(file, draft.sku || draft.name || "producto", { isDemo: admin.isDemo, authFetch });
      setImages((list) => [url, ...list]);
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    void run("Guardando…", async () => {
      if (price === null) throw new Error("Precio base no válido.");
      const cost = draft.cost ? parseMoney(draft.cost) : undefined;
      if (cost === null) throw new Error("Costo no válido.");
      if (draft.ean13 && !validEan) throw new Error("El EAN-13 no es válido.");
      if (!draft.categoryId) throw new Error("Elige una categoría.");

      const tierOverrides: Product["tierOverrides"] = {};
      for (const [index, tier] of PRICE_TIERS.entries()) {
        const { mode, value } = tiers[index];
        if (!mode) continue;
        const parsed = mode === "price" ? parseMoney(value) : Number(value.replace(",", "."));
        if (value === "" || parsed === null || !(parsed >= 0) || (mode === "percent" && parsed > 100)) {
          throw new Error(`Nivel ${tier}: valor no válido.`);
        }
        tierOverrides[tier] = { type: mode, value: parsed };
      }

      await admin.saveProduct({
        cost,
        initialStock,
        product: {
          id: product?.id,
          ean13: draft.ean13 || (await admin.nextEan()),
          name: draft.name.trim(),
          brand: draft.brand.trim() || undefined,
          quantity: draft.quantity.trim() || undefined,
          sku: draft.sku.trim(),
          categoryId: draft.categoryId,
          unit: draft.unit.trim(),
          description: draft.description.trim(),
          stock: Number(draft.stock),
          minStock: Number(draft.minStock),
          basePrice: price,
          tierOverrides: Object.keys(tierOverrides).length ? tierOverrides : undefined,
          imageUrls: images,
          active,
        },
      });
      router.push("/admin/productos");
    });
  }

  const preview = (index: number) => {
    if (price === null) return "—";
    const { mode, value } = tiers[index];
    const parsed = mode === "price" ? parseMoney(value) : Number(value.replace(",", "."));
    const tier = PRICE_TIERS[index];
    const sample = {
      basePrice: price,
      categoryId: draft.categoryId,
      tierOverrides: mode && value !== "" && parsed !== null ? { [tier]: { type: mode, value: parsed } } : undefined,
    } as Product;
    return formatMoney(priceProduct(sample, tier, admin).unitPrice, admin.settings);
  };

  return (
    <div className="max-w-2xl">
      <Link href="/admin/productos" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent">
        <ChevronLeftIcon size={16} />Productos
      </Link>
      <h1 className="text-2xl font-semibold">{product ? "Editar producto" : "Nuevo producto"}</h1>

      <form onSubmit={submit} className="mt-3 space-y-4">
        <fieldset className="space-y-2 rounded-card bg-surface p-3">
          <label className="block text-sm font-semibold" htmlFor="ean13">EAN-13</label>
          <div className="flex flex-wrap gap-2">
            {/* Un lector USB termina con Enter: busca en vez de guardar. */}
            <input id="ean13" value={draft.ean13} inputMode="numeric" autoComplete="off" placeholder="Pistolea, escanea o escribe"
              className="field min-w-0 flex-1 bg-canvas tabular-nums" onChange={(e) => changeEan(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (validEan) void lookup(draft.ean13); } }} />
            <button type="button" className="btn-secondary bg-canvas" onClick={() => setScanning(true)}><ScanIcon size={18} />Cámara</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary bg-canvas" disabled={!validEan || busy !== ""} onClick={() => void lookup(draft.ean13)}>Buscar datos</button>
            <button type="button" className="btn-secondary bg-canvas" disabled={busy !== ""}
              onClick={() => void run("Generando…", async () => set({ ean13: await admin.nextEan() }))}>Generar EAN-13 interno</button>
          </div>
          {draft.ean13 && !validEan && (
            <p className="text-sm text-danger">{draft.ean13.length < 13 ? "Faltan dígitos." : "El dígito verificador no coincide."}</p>
          )}
          {!draft.ean13 && <p className="text-xs text-muted">Si lo dejas vacío se genera un código interno al guardar.</p>}
          {lookupNote && <p role="status" className="text-sm text-warning">{lookupNote}</p>}
          {found && (
            <div className="flex items-center gap-3 rounded-xl bg-canvas p-2">
              <ProductImage product={{ name: found.name, imageUrls: images }} size={200} className="w-20 shrink-0" />
              <div className="text-sm">
                <p className="font-medium">{found.name}</p>
                {found.categorySuggested && <p className="text-xs text-muted">Categoría sugerida: {found.categorySuggested}</p>}
                <span className="mt-1 inline-block rounded-md bg-success/10 px-1.5 py-0.5 text-xs font-semibold text-success">
                  {SOURCE_LABELS[found.source]}
                </span>
                {found.source !== "catalog" && <p className="mt-1 text-[11px] text-muted">Aportada por usuarios, licencia CC BY-SA. Revisa que corresponda.</p>}
              </div>
            </div>
          )}
          {validEan && <BarcodeEAN13 code={draft.ean13} label={draft.name} height={45} printable className="rounded-xl bg-canvas p-2" />}
        </fieldset>

        <Field label="Nombre" required {...bind("name")} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marca" {...bind("brand")} />
          <Field label="Presentación" placeholder="500 ml" {...bind("quantity")} />
          <Field label="SKU" required {...bind("sku")} />
          <Field label="Unidad de venta" required {...bind("unit")} />
        </div>
        <label className="block text-sm font-medium">Categoría
          <select required className="field mt-1 w-full" {...bind("categoryId")}>
            <option value="" disabled>Elige una</option>
            {admin.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nueva categoría" aria-label="Nueva categoría" className="field min-w-0 flex-1" />
          <button type="button" className="btn-secondary" disabled={!newCategory.trim()}
            onClick={() => void run("Guardando…", async () => {
              set({ categoryId: (await admin.addCategory(newCategory)).id });
              setNewCategory("");
            })}>Crear</button>
        </div>
        <label className="block text-sm font-medium">Descripción
          <textarea rows={3} className="field mt-1 w-full py-2" {...bind("description")} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio base (Nivel 1)" required inputMode="decimal" {...bind("price")} />
          <Field label="Costo (solo admin)" inputMode="decimal" {...bind("cost")} />
          <Field label="Stock" type="number" min={0} step={1} required {...bind("stock")} />
          <Field label="Stock mínimo" type="number" min={0} step={1} required {...bind("minStock")} />
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">Precios por nivel</legend>
          {PRICE_TIERS.map((tier, index) => (
            <div key={tier} className="mt-2 flex items-center gap-2 text-sm">
              <span className="w-6 font-medium">N{tier}</span>
              <select aria-label={`Nivel ${tier}: tipo`} className="field min-w-0 flex-1" value={tiers[index].mode}
                onChange={(e) => setTiers(tiers.map((t, i) => (i === index ? { mode: e.target.value as TierDraft["mode"], value: "" } : t)))}>
                <option value="">Heredado</option>
                <option value="percent">Descuento %</option>
                <option value="price">Precio fijo</option>
              </select>
              <input aria-label={`Nivel ${tier}: valor`} inputMode="decimal" disabled={!tiers[index].mode} value={tiers[index].value}
                className="field w-20 disabled:opacity-40" onChange={(e) => setTiers(tiers.map((t, i) => (i === index ? { ...t, value: e.target.value } : t)))} />
              <span className="w-20 text-right font-semibold tabular-nums">{preview(index)}</span>
            </div>
          ))}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold">Fotos</legend>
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
          <input placeholder="o pega una URL de ImageKit y pulsa Enter" aria-label="URL de imagen" className="field mt-2 w-full"
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const url = e.currentTarget.value.trim();
              if (url.startsWith("https://")) { setImages([url, ...images.filter((u) => u !== url)]); e.currentTarget.value = ""; }
            }} />
        </fieldset>

        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-accent" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Activo (visible en la tienda)
        </label>

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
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
      {scanning && <BarcodeScanner onClose={() => setScanning(false)} onDetect={(code) => { setScanning(false); changeEan(code); }} />}
    </div>
  );
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input {...props} className="field mt-1 w-full" />
    </label>
  );
}
