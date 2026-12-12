/** Bandeja de solicitudes mayoristas (solo administradores). */
import { connection } from "next/server";
import { adminDb } from "@/lib/firebase-server/admin";
import { fail, requireAdmin } from "@/lib/firebase-server/require-admin";
import type { WholesaleRequest } from "@/lib/wholesale-request";

export async function GET(request: Request) {
  await connection();
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const snap = await adminDb().collection("wholesale_requests").where("status", "==", "pending").get();
  const requests = snap.docs.map((d) => d.data() as WholesaleRequest).sort((a, b) => a.createdAt - b.createdAt);
  return Response.json({ requests });
}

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
