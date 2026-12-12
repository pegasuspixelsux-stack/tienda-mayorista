/** Acceso mayorista: teléfono + PIN -> token personalizado de Firebase. */
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase-server/admin";
import { verifyPin } from "@/lib/firebase-server/pin";
import { nextPinFailure } from "@/lib/pin-lockout";
import { PIN_PATTERN } from "@/lib/pin-policy";
import type { PinCredential, UserProfile } from "@/types";

const fail = (status: number, error: string) => Response.json({ error }, { status });
const WRONG = "Teléfono o PIN incorrecto.";

export async function POST(request: Request) {
  const pepper = process.env.PIN_PEPPER;
  if (!isAdminConfigured() || !pepper) return fail(503, "El acceso con PIN no está configurado.");

  const body = await request.json().catch(() => null);
  const phone: unknown = body?.phone;
  const pin: unknown = body?.pin;
  if (typeof phone !== "string" || !/^\+\d{8,15}$/.test(phone)) return fail(400, WRONG);
  if (typeof pin !== "string" || !PIN_PATTERN.test(pin)) return fail(400, WRONG);

  try {
    const db = adminDb();
    const ref = db.doc(`pinCredentials/${phone}`);

    // En transacción para que los intentos simultáneos se cuenten todos.
    const result = await db.runTransaction(async (tx) => {
      const credential = (await tx.get(ref)).data() as PinCredential | undefined;
      if (!credential) return { status: "wrong" as const };

      const now = Date.now();
      if (credential.lockedUntil && credential.lockedUntil > now) {
        return { status: "locked" as const };
      }
      if (!verifyPin(pin, credential, pepper)) {
        tx.update(ref, { ...nextPinFailure(credential.failedAttempts, now), updatedAt: now });
        return { status: "wrong" as const };
      }
      tx.update(ref, { failedAttempts: 0, lockedUntil: null, updatedAt: now });
      return { status: "ok" as const, uid: credential.uid };
    });

    if (result.status === "locked") {
      return fail(429, "Cuenta bloqueada por intentos fallidos. Espera o contacta al comercio.");
    }
    if (result.status === "wrong") return fail(401, WRONG);

    const user = (await db.doc(`users/${result.uid}`).get()).data() as UserProfile | undefined;
    if (!user || user.role !== "wholesale") return fail(401, WRONG);
    if (user.status !== "active") return fail(403, "La cuenta está suspendida.");

    return Response.json({ token: await adminAuth().createCustomToken(result.uid) });
  } catch (error) {
    console.error("Error en el acceso con PIN", error);
    return fail(500, "No se pudo iniciar sesión. Inténtalo de nuevo.");
  }
}
