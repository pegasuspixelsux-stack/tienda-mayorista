/** Consulta por EAN-13 con caché en Firestore. */
import { connection } from "next/server";
import { validateEAN13 } from "@/lib/ean13";
import { lookupProductByEAN13, type LookupCache, type LookupResult } from "@/lib/eanLookup";
import { adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { fail, requireStaff } from "@/lib/firebase-server/require-admin";
import type { EanCatalogEntry, Product } from "@/types";

const firestoreCache: LookupCache = {
  async get(ean13) {
    const db = adminDb();
    const own = await db.collection("products").where("ean13", "==", ean13).limit(1).get();
    if (!own.empty) {
      const product = own.docs[0].data() as Product;
      return {
        name: product.name,
        ...(product.brand && { brand: product.brand }),
        ...(product.quantity && { quantity: product.quantity }),
        ...(product.imageUrls[0] && { imageUrl: product.imageUrls[0] }),
        source: "catalog",
      };
    }
    const entry = (await db.doc(`ean_catalog/${ean13}`).get()).data() as EanCatalogEntry | undefined;
    if (!entry) return null;
    const result: Partial<EanCatalogEntry> = { ...entry };
    delete result.ean13;
    delete result.fetchedAt;
    return result as LookupResult;
  },
  async set(ean13, result) {
    await adminDb().doc(`ean_catalog/${ean13}`).set({ ...result, ean13, fetchedAt: Date.now() });
  },
};

export async function GET(request: Request) {
  await connection();
  // En modo demostración (sin Firebase) la consulta es abierta: solo llega a dos dominios fijos.
  const live = isAdminConfigured();
  if (live) {
    const denied = await requireStaff(request, ["admin", "catalog"]);
    if (denied) return denied;
  }

  const ean13 = new URL(request.url).searchParams.get("ean") ?? "";
  if (!validateEAN13(ean13)) return fail(400, "EAN-13 no válido.");

  try {
    const result = await lookupProductByEAN13(ean13, { cache: live ? firestoreCache : undefined });
    return Response.json({ result });
  } catch (error) {
    console.error("Error al consultar el EAN", error);
    return fail(502, "Open Food Facts no responde. Inténtalo más tarde.");
  }
}
