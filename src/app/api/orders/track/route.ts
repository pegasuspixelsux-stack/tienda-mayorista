/**
 * Seguimiento sin cuenta. Los números son correlativos, así que solo se
 * devuelve el estado: nada personal ni el contenido del pedido.
 */
import { connection } from "next/server";
import { adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { fail } from "@/lib/firebase-server/require-admin";
import { normalizeOrderNumber } from "@/lib/order-number";
import type { Order } from "@/types";

export async function GET(request: Request) {
  await connection();
  if (!isAdminConfigured()) return fail(503, "El seguimiento no está configurado.");
  const number = normalizeOrderNumber(new URL(request.url).searchParams.get("number") ?? "");
  if (!number) return fail(400, "Escribe el número como aparece en tu comprobante.");
  const snap = await adminDb().collection("orders").where("number", "==", number).limit(1).get();
  const order = snap.docs[0]?.data() as Order | undefined;
  if (!order) return fail(404, "No encontramos ese pedido.");
  return Response.json({ number: order.number, status: order.status, createdAt: order.createdAt });
}
