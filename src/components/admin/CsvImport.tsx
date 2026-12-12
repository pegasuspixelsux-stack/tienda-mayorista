"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeftIcon, DownloadIcon } from "@/components/Icons";
import { decodeCsv, parseCsv, planImport, type ImportPlan } from "@/lib/csv";
import { useAdmin } from "./AdminProvider";

const TEMPLATE = "nombre,categoria,presentacion,descripcion,precio,foto,activo\n";

export function CsvImport() {
  const admin = useAdmin();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<string[] | null>(null);
  const [fileError, setFileError] = useState("");

  async function load(file: File | undefined) {
    if (!file) return;
    setReport(null);
    setFileError("");
    const rows = parseCsv(decodeCsv(await file.arrayBuffer()));
    if (rows.length === 0 || !("nombre" in rows[0])) {
      setPlan(null);
      return setFileError("El archivo necesita una cabecera con la columna nombre y al menos una fila.");
    }
    setPlan(planImport(rows, admin));
  }

  async function apply(current: ImportPlan) {
    // Las filas rechazadas al revisar siguen visibles en el informe final.
    const messages = current.errors.map((e) => `Fila ${e.line}: ${e.message}`);
    let saved = 0;
    try {
      await admin.saveCategories(current.newCategories);
    } catch (error) {
      return setReport([`No se importó nada: no se pudieron crear las categorías (${error instanceof Error ? error.message : "error"}).`]);
    }
    for (const [index, { line, product }] of current.items.entries()) {
      setProgress({ done: index, total: current.items.length });
      try {
        await admin.saveProduct({ product });
        saved++;
      } catch (error) {
        messages.push(`Fila ${line}: ${error instanceof Error ? error.message : "no se guardó"}`);
      }
    }
    messages.unshift(`${saved} de ${current.items.length + current.errors.length} filas guardadas.`);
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
        Las filas se emparejan por nombre y presentación. Para cambiar precios basta con <code>nombre,presentacion,precio</code>:
        las columnas vacías no cambian. Un producto nuevo necesita nombre, categoria y precio; las categorías que falten se crean solas.
      </p>
      <a className="btn-secondary" download="plantilla-productos.csv" href={`data:text/csv;charset=utf-8,%EF%BB%BF${encodeURIComponent(TEMPLATE)}`}>
        <DownloadIcon size={18} />Plantilla
      </a>
      <input type="file" accept=".csv,text/csv" aria-label="Archivo CSV" disabled={progress !== null}
        className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-surface file:px-4 file:font-semibold"
        onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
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
          <p className="text-sm tabular-nums">Guardando: {progress.done} de {progress.total}. No cierres esta página.</p>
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
