/** Alta y edición de clientes: cuenta de Auth, perfil y PIN. */
import { parseCustomer } from "@/lib/customer-request";
import { adminAuth, adminDb } from "@/lib/firebase-server/admin";
import { hashPin } from "@/lib/firebase-server/pin";
import { fail, requireAdmin } from "@/lib/firebase-server/require-admin";
import { isStaffRole } from "@/lib/permissions";
import type { PinCredential, UserProfile } from "@/types";

const AUTH_ERRORS: Record<string, string> = {
  "auth/phone-number-already-exists": "Ese teléfono ya pertenece a otra cuenta.",
  "auth/email-already-exists": "Ese correo ya pertenece a otra cuenta.",
  "auth/invalid-phone-number": "El teléfono no es válido.",
};

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const input = parseCustomer(await request.json().catch(() => null));
  if (!input) return fail(400, "Revisa los datos del cliente.");

  const pepper = process.env.PIN_PEPPER;
  if (input.pin && !pepper) return fail(503, "Falta PIN_PEPPER en el servidor.");

  try {
    const auth = adminAuth();
    const db = adminDb();
    const current = input.id
      ? ((await db.doc(`users/${input.id}`).get()).data() as UserProfile | undefined)
      : undefined;
    if (input.id && !current) return fail(404, "El cliente no existe.");
    if (isStaffRole(current?.role)) return fail(403, "Las cuentas del panel no se editan aquí.");

    const oldPinRef = current?.phone ? db.doc(`pinCredentials/${current.phone}`) : null;
    const oldPin = oldPinRef ? ((await oldPinRef.get()).data() as PinCredential | undefined) : undefined;
    if (input.role === "wholesale" && !input.pin && !oldPin) {
      return fail(400, "Asigna un PIN de 4 dígitos.");
    }

    const account = {
      displayName: input.displayName,
      disabled: input.status === "suspended",
      ...(input.email && { email: input.email }),
      ...(input.phone && { phoneNumber: input.phone }),
    };
    const uid = input.id
      ? (await auth.updateUser(input.id, account)).uid
      : (await auth.createUser(account)).uid;
    await auth.setCustomUserClaims(uid, { role: input.role });
    // La suspensión cierra las sesiones abiertas.
    if (input.status === "suspended") await auth.revokeRefreshTokens(uid);

    const now = Date.now();
    const profile: UserProfile = {
      id: uid,
      role: input.role,
      status: input.status,
      priceTier: input.priceTier,
      displayName: input.displayName,
      paymentTerms: input.paymentTerms,
      creditLimit: input.creditLimit,
      favoriteProductIds: current?.favoriteProductIds ?? [],
      createdAt: current?.createdAt ?? now,
      ...(current?.lastOrderAt && { lastOrderAt: current.lastOrderAt }),
      ...(input.businessName && { businessName: input.businessName }),
      ...(input.email && { email: input.email }),
      ...(input.phone && { phone: input.phone }),
      ...(input.address && { address: input.address }),
    };

    const batch = db.batch();
    batch.set(db.doc(`users/${uid}`), profile);
    const keepsPin = input.role === "wholesale";
    if (oldPinRef && (!keepsPin || current?.phone !== input.phone)) batch.delete(oldPinRef);
    if (keepsPin) {
      const pinRef = db.doc(`pinCredentials/${input.phone}`);
      if (input.pin) {
        batch.set(pinRef, {
          uid,
          ...hashPin(input.pin, pepper!),
          failedAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        });
      } else if (current?.phone !== input.phone) {
        batch.set(pinRef, { ...oldPin!, updatedAt: now });
      }
    }
    await batch.commit();
    return Response.json({ id: uid });
  } catch (error) {
    const message = AUTH_ERRORS[(error as { code?: string }).code ?? ""];
    if (message) return fail(409, message);
    console.error("Error al guardar el cliente", error);
    return fail(500, "No se pudo guardar el cliente.");
  }
}
