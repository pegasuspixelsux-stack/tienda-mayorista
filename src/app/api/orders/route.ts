/**
 * Creación de pedidos. Recalcula todos los importes con datos de Firestore,
 * descuenta stock y guarda el costo, en una sola transacción.
 */
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { parseOrderRequest } from "@/lib/order-request";
import { quoteOrder } from "@/lib/pricing";
import type { Category, Order, Product, ProductCost, StoreSettings, UserProfile } from "@/types";

const fail = (status: number, error: string, extra: object = {}) =>
  Response.json({ error, ...extra }, { status });

export async function POST(request: Request) {
  if (!isAdminConfigured()) return fail(503, "Los pedidos no están configurados.");

  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return fail(401, "Inicia sesión para confirmar el pedido.");

  let uid: string;
  try {
    uid = (await adminAuth().verifyIdToken(token, true)).uid;
  } catch {
    return fail(401, "Tu sesión expiró. Vuelve a iniciar sesión.");
  }

  const input = parseOrderRequest(await request.json().catch(() => null));
  if (!input) return fail(400, "Revisa los datos del pedido.");

  try {
    const db = adminDb();
    const orderRef = db.doc(`orders/${uid}_${input.requestId}`);
    const productIds = [...new Set(input.items.map((i) => i.productId))];

    return await db.runTransaction(async (tx) => {
      // Firestore exige todas las lecturas antes de la primera escritura.
      const previous = await tx.get(orderRef);
      if (previous.exists) return Response.json({ order: previous.data() });

      const userRef = db.doc(`users/${uid}`);
      const counterRef = db.doc("counters/orders");
      const [userSnap, settingsSnap, counterSnap] = await tx.getAll(
        userRef,
        db.doc("settings/store"),
        counterRef,
      );
      const productSnaps = await tx.getAll(...productIds.map((id) => db.doc(`products/${id}`)));
      const costSnaps = await tx.getAll(...productIds.map((id) => db.doc(`productCosts/${id}`)));
      const categorySnaps = await tx.get(db.collection("categories"));

      const user = userSnap.data() as UserProfile | undefined;
      const settings = settingsSnap.data() as StoreSettings | undefined;
      if (!user) return fail(403, "Tu cuenta no tiene perfil.");
      if (!settings) return fail(503, "La tienda no está configurada.");
      if (settings.maintenance) return fail(503, "La tienda está en mantenimiento.");
      if (!settings.paymentMethods[input.paymentMethod]) {
        return fail(409, "Ese método de pago no está disponible.");
      }

      const products = productSnaps.filter((s) => s.exists).map((s) => s.data() as Product);
      const quote = quoteOrder({
        items: input.items,
        products,
        categories: categorySnaps.docs.map((d) => d.data() as Category),
        settings,
        customer: user,
      });

      if (quote.issues.length > 0) {
        return fail(409, "El carrito cambió. Revísalo antes de confirmar.", {
          issues: quote.issues,
        });
      }
      if (quote.totals.total !== input.expectedTotal) {
        return fail(409, "Los precios cambiaron. Revisa el total antes de confirmar.");
      }

      const now = Date.now();
      const sequence = ((counterSnap.data()?.last as number | undefined) ?? 1000) + 1;
      const order: Order = {
        id: orderRef.id,
        number: `P-${sequence}`,
        customerId: uid,
        customerName: user.businessName || user.displayName,
        ...(user.phone && { customerPhone: user.phone }),
        customerType: user.role === "wholesale" ? "wholesale" : "retail",
        priceTier: quote.tier,
        status: "pending",
        lines: quote.lines,
        totals: quote.totals,
        paymentMethod: input.paymentMethod,
        deliveryAddress: input.deliveryAddress,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };

      const costs = new Map(
        costSnaps.filter((s) => s.exists).map((s) => [s.id, (s.data() as ProductCost).cost]),
      );
      const unitCosts = Object.fromEntries(
        quote.lines.map((l) => [l.productId, costs.get(l.productId) ?? 0]),
      );

      tx.create(orderRef, order);
      tx.create(db.doc(`orderCosts/${orderRef.id}`), {
        orderId: orderRef.id,
        unitCosts,
        totalCost: quote.lines.reduce((sum, l) => sum + unitCosts[l.productId] * l.quantity, 0),
      });
      for (const line of quote.lines) {
        const product = products.find((p) => p.id === line.productId)!;
        tx.update(db.doc(`products/${line.productId}`), {
          stock: product.stock - line.quantity,
          salesCount: FieldValue.increment(line.quantity),
          updatedAt: now,
        });
      }
      tx.set(counterRef, { last: sequence });
      tx.update(userRef, { lastOrderAt: now });

      return Response.json({ order }, { status: 201 });
    });
  } catch (error) {
    console.error("Error al crear el pedido", error);
    return fail(500, "No se pudo crear el pedido. Inténtalo de nuevo.");
  }
}
