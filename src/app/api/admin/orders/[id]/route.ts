/** Cambio de estado de un pedido, devolviendo o descontando stock. */
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-server/admin";
import { fail, requireStaff } from "@/lib/firebase-server/require-admin";
import { ORDER_STATUSES, stockEffect } from "@/lib/orders-admin";
import type { Order, OrderStatus, Product } from "@/types";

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

      const effect = stockEffect(order.status, status);
      const now = Date.now();
      if (effect !== 0) {
        const snaps = await tx.getAll(...order.lines.map((l) => db.doc(`products/${l.productId}`)));
        const updates: [(typeof snaps)[number]["ref"], number, number][] = [];
        for (const [index, snap] of snaps.entries()) {
          if (!snap.exists) continue; // producto eliminado
          const line = order.lines[index];
          const stock = (snap.data() as Product).stock + effect * line.quantity;
          if (stock < 0) return fail(409, `No hay stock suficiente de ${line.name}.`);
          updates.push([snap.ref, stock, -effect * line.quantity]);
        }
        for (const [productRef, stock, sold] of updates) {
          tx.update(productRef, { stock, salesCount: FieldValue.increment(sold), updatedAt: now });
        }
      }
      tx.update(ref, { status, updatedAt: now });
      return Response.json({ ok: true });
    });
  } catch (error) {
    console.error("Error al cambiar el estado", error);
    return fail(500, "No se pudo cambiar el estado.");
  }
}
