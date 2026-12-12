import "server-only";

import type { StaffRole, UserProfile } from "@/types";
import { adminAuth, adminDb, isAdminConfigured } from "./admin";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Devuelve una respuesta de error, o null si quien llama es personal activo con
 * alguno de esos roles. Se lee el perfil: una baja surte efecto al instante.
 */
export async function requireStaff(
  request: Request,
  roles: readonly StaffRole[],
): Promise<Response | null> {
  if (!isAdminConfigured()) return fail(503, "El servidor no está configurado.");
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return fail(401, "Inicia sesión en el panel.");
  try {
    const { uid } = await adminAuth().verifyIdToken(token, true);
    const profile = (await adminDb().doc(`users/${uid}`).get()).data() as UserProfile | undefined;
    const allowed = profile?.status === "active" && roles.includes(profile.role as StaffRole);
    return allowed ? null : fail(403, "Sin permiso.");
  } catch {
    return fail(401, "Tu sesión expiró. Vuelve a iniciar sesión.");
  }
}

export const requireAdmin = (request: Request) => requireStaff(request, ["admin"]);
