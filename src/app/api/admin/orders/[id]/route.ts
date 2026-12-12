/** Cambio de estado de un pedido. */
import { adminDb } from "@/lib/firebase-server/admin";
import { fail, requireStaff } from "@/lib/firebase-server/require-admin";
import { canMoveTo, ORDER_STATUSES } from "@/lib/orders-admin";
import type { Order, OrderStatus } from "@/types";

export async function PATCH(request: Request, { params }: RouteContext<"/api/admin/orders/[id]">) {
  const denied = await requireStaff(request, ["admin", "picker"]);
  if (denied) return denied;

  const { id } = await params;
  const status = (await request.json().catch(() => null))?.status as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) return fail(400, "Estado no válido.");

  try {
    const db = adminDb();
    const ref = db.doc(`orders/${id}`);
    return await db.runTransaction(async (tx) => {
      const order = (await tx.get(ref)).data() as Order | undefined;
      if (!order) return fail(404, "El pedido no existe.");
      if (!canMoveTo(order.status, status)) return fail(409, "Primero confirma el pago.");
      tx.update(ref, { status, updatedAt: Date.now() });
      return Response.json({ ok: true });
    });
  } catch (error) {
    console.error("Error al cambiar el estado", error);
    return fail(500, "No se pudo cambiar el estado.");
  }
}
