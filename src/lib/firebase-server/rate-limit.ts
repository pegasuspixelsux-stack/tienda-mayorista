/**
 * Freno a envíos masivos en rutas públicas. Cuenta en rate_limits (solo Admin
 * SDK: las reglas no la abren al navegador). No se guarda la IP, solo su huella.
 */
import "server-only";
import { createHmac } from "node:crypto";
import { nextWindow, type RateWindow } from "../rate-limit";
import { adminDb } from "./admin";

const HOUR = 60 * 60 * 1000;

export async function allowRequest(request: Request, scope: string, limit: number): Promise<boolean> {
  // Vercel fija estas cabeceras; el cliente no puede falsearlas allí.
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return true;
  const key = createHmac("sha256", process.env.PIN_PEPPER ?? scope).update(ip).digest("hex").slice(0, 32);
  try {
    const db = adminDb();
    const ref = db.doc(`rate_limits/${scope}_${key}`);
    return await db.runTransaction(async (tx) => {
      const result = nextWindow((await tx.get(ref)).data() as RateWindow | undefined, Date.now(), limit, HOUR);
      if (result.allowed) tx.set(ref, result.window);
      return result.allowed;
    });
  } catch (error) {
    // Si el contador falla, no se bloquea la venta.
    console.error("Error en el límite de envíos", error);
    return true;
  }
}
