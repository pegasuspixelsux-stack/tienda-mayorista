/**
 * Creación de pedidos. Recalcula todos los importes con datos de Firestore.
 * Sin sesión mayorista el pedido es de invitado, a precio público.
 */
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { allowRequest } from "@/lib/firebase-server/rate-limit";
import { deliveryTotals, GUEST_ID, MAX_GUEST_PENDING, orderNumber } from "@/lib/order-number";
import { parseOrderRequest } from "@/lib/order-request";
import { quoteOrder } from "@/lib/pricing";
import { toProduct } from "@/lib/products";
import type { Category, FrontOffer, Order, StoreSettings, UserProfile } from "@/types";

const fail = (status: number, error: string, extra: object = {}) =>
  Response.json({ error, ...extra }, { status });

export async function POST(request: Request) {
  if (!isAdminConfigured()) return fail(503, "Los pedidos no están configurados.");

  let uid: string | null = null;
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (token) {
    try {
      uid = (await adminAuth().verifyIdToken(token, true)).uid;
    } catch {
      return fail(401, "Tu sesión expiró. Vuelve a entrar con tu PIN.");
    }
  }

  const input = parseOrderRequest(await request.json().catch(() => null));
  if (!input) return fail(400, "Revisa los datos del pedido.");
  // Margen amplio: varias personas pueden compartir IP en una red móvil.
  if (!uid && !(await allowRequest(request, "orders", 30))) {
    return fail(429, "Demasiados pedidos seguidos. Espera un rato o contacta al comercio.");
  }

  try {
    const db = adminDb();
    const orderRef = db.doc(`orders/${uid ?? GUEST_ID}_${input.requestId}`);
    const productIds = [...new Set(input.items.map((i) => i.productId))];

    return await db.runTransaction(async (tx) => {
      // Firestore exige todas las lecturas antes de la primera escritura.
      const previous = await tx.get(orderRef);
      if (previous.exists) return Response.json({ order: previous.data() });

      const counterRef = db.doc("counters/orders");
      const [settingsSnap, offersSnap, counterSnap] = await tx.getAll(
        db.doc("settings/store"), db.doc("settings/offers"), counterRef);
      const account = uid
        ? ((await tx.get(db.doc(`users/${uid}`))).data() as UserProfile | undefined)
        : undefined;
      // Solo un mayorista compra con su cuenta; el resto es invitado.
      const user = account?.role === "wholesale" ? account : null;
      const phone = user?.phone ?? input.customerPhone;
      const name = user ? user.businessName || user.displayName : input.customerName;
      if (!name || !phone) return fail(400, "Faltan tu nombre y teléfono.");

      const pending = user
        ? 0
        : (await tx.get(db.collection("orders").where("customerPhone", "==", phone)
            .where("status", "==", "pending_payment").limit(MAX_GUEST_PENDING))).size;
      if (pending >= MAX_GUEST_PENDING) {
        return fail(429, "Ya tienes varios pedidos pendientes de pago. Contacta al comercio.");
      }

      const productSnaps = await tx.getAll(...productIds.map((id) => db.doc(`products/${id}`)));
      const categorySnaps = await tx.get(db.collection("categories"));

      const settings = settingsSnap.data() as StoreSettings | undefined;
      if (!settings) return fail(503, "La tienda no está configurada.");
      if (settings.maintenance) return fail(503, "La tienda está en mantenimiento.");

      const quote = quoteOrder({
        items: input.items,
        products: productSnaps.filter((s) => s.exists).map((s) => toProduct(s.data()!)),
        categories: categorySnaps.docs.map((d) => d.data() as Category),
        settings: { ...settings, offers: (offersSnap.data()?.items as FrontOffer[] | undefined) ?? [] },
        customer: user,
        taxExempt: input.taxExempt,
      });
      if (quote.issues.length > 0) {
        return fail(409, "El carrito cambió. Revísalo antes de confirmar.", { issues: quote.issues });
      }
      const totals = deliveryTotals(quote.totals, input.deliveryAddress);
      if (totals.total !== input.expectedTotal) {
        return fail(409, "Los precios cambiaron. Revisa el total antes de confirmar.");
      }

      const now = Date.now();
      const sequence = ((counterSnap.data()?.last as number | undefined) ?? 0) + 1;
      const order: Order = {
        id: orderRef.id,
        number: orderNumber(sequence),
        customerId: user ? uid! : GUEST_ID,
        customerName: name,
        customerPhone: phone,
        customerType: user ? "wholesale" : "guest",
        priceTier: quote.tier,
        status: "pending_payment",
        lines: quote.lines,
        totals,
        ...(totals.taxExempt !== undefined && { taxId: user!.taxId }),
        paymentMethod: input.paymentMethod,
        deliveryAddress: input.deliveryAddress,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };

      tx.create(orderRef, order);
      tx.set(counterRef, { last: sequence });
      if (user) tx.update(db.doc(`users/${uid}`), { lastOrderAt: now });
      return Response.json({ order }, { status: 201 });
    });
  } catch (error) {
    console.error("Error al crear el pedido", error);
    return fail(500, "No se pudo crear el pedido. Inténtalo de nuevo.");
  }
}
