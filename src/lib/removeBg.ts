"use client";

/**
 * Quita el fondo de una foto en el navegador y devuelve un PNG transparente.
 * Usa un modelo de segmentación local: no genera imágenes ni envía la foto a
 * ningún servicio. La primera vez descarga el modelo (decenas de MB).
 */

/** Recorta los márgenes vacíos y limita el tamaño del resultado. */
async function trim(source: Blob, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const full = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = full.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const { data, width, height } = context.getImageData(0, 0, full.width, full.height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 12) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) throw new Error("No se reconoció ningún producto en la foto.");

  const [w, h] = [right - left + 1, bottom - top + 1];
  const scale = Math.min(1, max / Math.max(w, h));
  const out = new OffscreenCanvas(Math.round(w * scale), Math.round(h * scale));
  out.getContext("2d")!.drawImage(full, left, top, w, h, 0, 0, out.width, out.height);
  return out.convertToBlob({ type: "image/png" });
}

export async function removeImageBackground(
  url: string,
  { onProgress, max = 800 }: { onProgress?: (percent: number) => void; max?: number } = {},
): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("No se pudo descargar la foto.");
  // La librería pesa mucho: solo se carga al usar el botón.
  const { removeBackground } = await import("@imgly/background-removal");
  const cut = await removeBackground(await response.blob(), {
    output: { format: "image/png" },
    progress: (key, current, total) => {
      if (key.startsWith("fetch:") && total > 0) onProgress?.(Math.round((current / total) * 100));
    },
  });
  return trim(cut, max);
}
