/** Aprobar o rechazar solicitudes mayoristas (solo administradores). */
import { adminDb } from "@/lib/firebase-server/admin";
import { fail, requireAdmin } from "@/lib/firebase-server/require-admin";

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const { phone, status } = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof phone !== "string" || !/^\+\d{8,15}$/.test(phone) || (status !== "approved" && status !== "rejected")) {
    return fail(400, "Solicitud no válida.");
  }
  await adminDb().doc(`wholesale_requests/${phone}`).update({ status });
  return Response.json({ ok: true });
}
