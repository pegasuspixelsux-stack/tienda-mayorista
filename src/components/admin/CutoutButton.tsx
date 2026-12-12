"use client";

/** "Recortar fondo a PNG": procesa en el navegador y sube el resultado. */
import { useState } from "react";
import { storePng } from "@/lib/images";
import { removeImageBackground } from "@/lib/removeBg";
import { authFetch, useAdmin } from "./AdminProvider";

export function CutoutButton({
  name,
  sourceUrl,
  done,
  onDone,
}: {
  name: string;
  sourceUrl: string | undefined;
  done: boolean;
  /** Sin URL: se descarta el recorte y se usa la foto original. */
  onDone: (url?: string) => void | Promise<void>;
}) {
  const { isDemo } = useAdmin();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function discard() {
    setError("");
    try {
      await onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  async function cut() {
    setError("");
    setStatus("Preparando…");
    try {
      const png = await removeImageBackground(sourceUrl!, {
        max: isDemo ? 400 : 800,
        onProgress: (percent) => setStatus(percent < 100 ? `Descargando modelo ${percent}%` : "Recortando…"),
      });
      setStatus("Subiendo…");
      await onDone(await storePng(png, `${name || "producto"}-png`, { isDemo, authFetch }));
    } catch (cause) {
      console.warn(cause);
      setError(cause instanceof Error ? cause.message : "No se pudo recortar la foto.");
    } finally {
      setStatus("");
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" disabled={!sourceUrl || status !== ""} onClick={cut}>
          {status || (done ? "Volver a recortar fondo" : "Recortar fondo a PNG")}
        </button>
        {done && !status && <button type="button" className="btn-secondary" onClick={discard}>Usar la foto original</button>}
      </div>
      {!sourceUrl && <p className="font-normal text-muted">El producto no tiene foto.</p>}
      {done && !status && <p role="status" className="font-normal text-success">PNG sin fondo listo. Revísalo: los envases blancos pueden quedar transparentes.</p>}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
