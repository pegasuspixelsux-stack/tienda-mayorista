"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeftIcon, DownloadIcon } from "@/components/Icons";
import { decodeCsv, parseCsv, planImport, type ImportPlan } from "@/lib/csv";
import { isInternalEAN13 } from "@/lib/ean13";
import { useAdmin } from "./AdminProvider";
import { copyExternalImage, fetchByEan } from "./enrich";

const TEMPLATE =
  "sku,ean13,nombre,categoria,unidad,marca,presentacion,precio,costo,stock,stock_minimo,nivel2,nivel3,nivel4,nivel5,imagen,activo\n";
/** Pausa entre consultas externas (límite de unas 100 por minuto). */
const PAUSE_MS = 800;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function CsvImport() {
  const admin = useAdmin();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [photos, setPhotos] = useState(false);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [report, setReport] = useState<string[] | null>(null);
  const [fileError, setFileError] = useState("");

  async function load(file: File | undefined) {
    if (!file) return;
    setReport(null);
    setFileError("");
    const rows = parseCsv(decodeCsv(await file.arrayBuffer()));
    if (rows.length === 0 || !("sku" in rows[0])) {
      setPlan(null);
      return setFileError("El archivo necesita una cabecera con la columna sku y al menos una fila.");
    }
    setPlan(planImport(rows, admin));
  }

  async function apply(current: ImportPlan) {
    // Las filas rechazadas al revisar siguen visibles en el informe final.
    const messages = current.errors.map((e) => `Fila ${e.line}: ${e.message}`);
    const saved: Awaited<ReturnType<typeof admin.saveProduct>>[] = [];
    const taken = current.items.map((i) => i.product.ean13).filter(Boolean);
    let done = 0;

    try {
      await admin.saveCategories(current.newCategories);
    } catch (error) {
      setProgress(null);
      return setReport([
        `No se importó nada: no se pudieron crear las categorías (${error instanceof Error ? error.message : "error"}).`,
      ]);
    }

    for (const { line, product, cost } of current.items) {
      setProgress({ label: "Guardando productos", done: done++, total: current.items.length });
      try {
        let { ean13 } = product;
        if (!ean13) {
          ean13 = await admin.nextEan(taken);
          taken.push(ean13);
        }
        const before = admin.products.find((p) => p.id === product.id);
        saved.push(await admin.saveProduct({ product: { ...product, ean13 }, cost, initialStock: before?.stock }));
      } catch (error) {
        messages.push(`Fila ${line}: ${error instanceof Error ? error.message : "no se guardó"}`);
      }
    }
    messages.unshift(`${saved.length} de ${current.items.length + current.errors.length} filas guardadas.`);

    if (photos) {
      const missing = saved.filter((p) => p.imageUrls.length === 0 && !isInternalEAN13(p.ean13));
      let added = 0;
      for (const [index, product] of missing.entries()) {
        setProgress({ label: "Buscando fotos", done: index, total: missing.length });
        try {
          const result = await fetchByEan(product.ean13);
          if (result?.imageUrl) {
            const url = await copyExternalImage(result.imageUrl, product.sku, admin.isDemo);
            await admin.saveProduct({ product: { ...product, imageUrls: [url] }, initialStock: product.stock });
            added++;
          }
        } catch (error) {
          messages.push(`${product.sku}: ${error instanceof Error ? error.message : "sin foto"}`);
        }
        await wait(PAUSE_MS);
      }
      messages.splice(1, 0, `${added} fotos añadidas de ${missing.length} productos sin imagen.`);
    }

    setProgress(null);
    setPlan(null);
    setReport(messages);
  }

  const creates = plan?.items.filter((i) => i.type === "create").length ?? 0;

  return (
    <div className="max-w-2xl space-y-3">
      <Link href="/admin/productos" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent">
        <ChevronLeftIcon size={16} />Productos
      </Link>
      <h1 className="text-2xl font-semibold">Importar CSV</h1>
      <p className="text-sm text-muted">
        Las filas se emparejan por SKU o, si no existe, por EAN-13. Para actualizar precios o stock basta con <code>sku,precio,stock</code>: las columnas vacías no cambian.
        Un producto nuevo necesita nombre, categoria y precio; las categorías que falten se crean solas.
        En nivel2 a nivel5, <code>85</code> es el precio final y <code>10%</code> es un descuento.
      </p>
      <a className="btn-secondary" download="plantilla-productos.csv" href={`data:text/csv;charset=utf-8,%EF%BB%BF${encodeURIComponent(TEMPLATE)}`}>
        <DownloadIcon size={18} />Plantilla
      </a>
      <input type="file" accept=".csv,text/csv" aria-label="Archivo CSV" disabled={progress !== null}
        className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-surface file:px-4 file:font-semibold"
        onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-accent" checked={photos} onChange={(e) => setPhotos(e.target.checked)} />
        Completar fotos faltantes automáticamente con Open Food Facts
      </label>
      {fileError && <p role="alert" className="text-sm text-danger">{fileError}</p>}

      {plan && (
        <section className="rounded-card bg-surface p-4">
          <p className="font-semibold tabular-nums">
            {creates} nuevos · {plan.items.length - creates} actualizaciones · {plan.errors.length} errores
          </p>
          {plan.newCategories.length > 0 && (
            <p className="mt-1 text-sm">Categorías que se crearán: {plan.newCategories.map((c) => c.name).join(", ")}.</p>
          )}
          {plan.errors.length > 0 && (
            <ul className="mt-2 max-h-48 overflow-y-auto text-sm text-danger">
              {plan.errors.map((e) => <li key={e.line}>Fila {e.line}: {e.message}</li>)}
            </ul>
          )}
          <button type="button" className="btn-primary mt-3" disabled={plan.items.length === 0 || progress !== null} onClick={() => void apply(plan)}>
            Aplicar {plan.items.length} filas{plan.errors.length > 0 && " válidas"}
          </button>
        </section>
      )}
      {progress && (
        <div role="status">
          <p className="text-sm tabular-nums">{progress.label}: {progress.done} de {progress.total}. No cierres esta página.</p>
          <progress className="w-full" value={progress.done} max={progress.total || 1} />
        </div>
      )}
      {report && (
        <ul role="status" className="rounded-card bg-surface p-4 text-sm">
          {report.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      )}
    </div>
  );
}
