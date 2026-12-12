import "server-only";

import { adminAuth, isAdminConfigured } from "./admin";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Devuelve una respuesta de error, o null si quien llama es administrador. */
export async function requireAdmin(request: Request): Promise<Response | null> {
  if (!isAdminConfigured()) return fail(503, "El servidor no está configurado.");
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return fail(401, "Inicia sesión como administrador.");
  try {
    const claims = await adminAuth().verifyIdToken(token, true);
    return claims.role === "admin" ? null : fail(403, "Sin permiso.");
  } catch {
    return fail(401, "Tu sesión expiró. Vuelve a iniciar sesión.");
  }
}
