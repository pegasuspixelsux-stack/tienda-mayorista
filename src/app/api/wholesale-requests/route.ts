/** Alta pública de solicitudes mayoristas. No crea cuentas ni precios. */
import { adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { allowRequest } from "@/lib/firebase-server/rate-limit";
import { fail } from "@/lib/firebase-server/require-admin";
import { parseWholesaleRequest, type WholesaleRequest } from "@/lib/wholesale-request";

export async function POST(request: Request) {
  if (!isAdminConfigured()) return fail(503, "Las solicitudes no están configuradas.");
  const input = parseWholesaleRequest(await request.json().catch(() => null));
  if (!input) return fail(400, "Completa los campos obligatorios con un teléfono válido.");
  if (!(await allowRequest(request, "wholesale", 5))) {
    return fail(429, "Demasiadas solicitudes seguidas. Inténtalo más tarde.");
  }

  try {
    // Una solicitud por teléfono: reenviar no la duplica ni reabre una resuelta.
    const ref = adminDb().doc(`wholesale_requests/${input.phone}`);
    await adminDb().runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as WholesaleRequest | undefined;
      if (current && current.status !== "rejected") return;
      tx.set(ref, { ...input, status: "pending", createdAt: Date.now() } satisfies WholesaleRequest);
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Error al guardar la solicitud", error);
    return fail(500, "No se pudo enviar. Inténtalo de nuevo.");
  }
}
