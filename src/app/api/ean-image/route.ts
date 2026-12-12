/**
 * Descarga fotos de Open Food Facts para que el navegador pueda convertirlas
 * (evita CORS). Solo dominios de la lista cerrada.
 */
import { connection } from "next/server";
import { isAllowedImageUrl, LOOKUP_USER_AGENT } from "@/lib/eanLookup";
import { isAdminConfigured } from "@/lib/firebase-server/admin";
import { fail, requireStaff } from "@/lib/firebase-server/require-admin";

const MAX_BYTES = 4 * 1024 * 1024;

export async function GET(request: Request) {
  await connection();
  if (isAdminConfigured()) {
    const denied = await requireStaff(request, ["admin", "catalog"]);
    if (denied) return denied;
  }

  const url = new URL(request.url).searchParams.get("url") ?? "";
  if (!isAllowedImageUrl(url)) return fail(400, "Imagen no permitida.");

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": LOOKUP_USER_AGENT },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/^image\/(jpeg|png|webp)/.test(type)) {
      return fail(502, "No se pudo obtener la imagen.");
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return fail(413, "La imagen es demasiado grande.");
    return new Response(bytes, {
      headers: { "content-type": type, "cache-control": "private, max-age=3600" },
    });
  } catch {
    return fail(502, "No se pudo obtener la imagen.");
  }
}
