"use client";

/** Consulta por EAN y copia de la foto a nuestro almacenamiento. */
import type { LookupResult } from "@/lib/eanLookup";
import { storeImage } from "@/lib/images";
import { authFetch } from "./AdminProvider";

export async function fetchByEan(ean13: string): Promise<LookupResult | null> {
  const response = await authFetch(`/api/admin/ean-lookup?ean=${ean13}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "No se pudo consultar el código.");
  return data.result ?? null;
}

/** La tienda no depende de servidores externos: se descarga, convierte y sube. */
export async function copyExternalImage(url: string, name: string, isDemo: boolean) {
  const response = await authFetch(`/api/ean-image?url=${encodeURIComponent(url)}`);
  if (!response.ok) throw new Error("No se pudo descargar la foto.");
  return storeImage(await response.blob(), name, { isDemo, authFetch });
}
