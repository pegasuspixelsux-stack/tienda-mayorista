/** Alta, edición y baja de las cuentas internas del panel. Solo administradores. */
import { adminAuth, adminDb } from "@/lib/firebase-server/admin";
import { fail, requireAdmin } from "@/lib/firebase-server/require-admin";
import { parseStaff, staffChangeError } from "@/lib/staff";
import type { UserProfile } from "@/types";

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const input = parseStaff(await request.json().catch(() => null));
  if (!input) return fail(400, "Revisa los datos del usuario.");
  if (!input.id && !input.password) return fail(400, "Asigna una contraseña.");

  try {
    const auth = adminAuth();
    const db = adminDb();
    const token = request.headers.get("authorization")!.slice(7);
    const acting = (await auth.verifyIdToken(token)).uid;
    const staff = await db.collection("users").where("role", "in", ["admin", "picker", "catalog"]).get();
    const users = staff.docs.map((d) => d.data() as UserProfile);
    const current = input.id
      ? ((await db.doc(`users/${input.id}`).get()).data() as UserProfile | undefined)
      : undefined;
    if (input.id && !current) return fail(404, "El usuario no existe.");
    const problem = staffChangeError(input, current ? [...users, current] : users, acting);
    if (problem) return fail(409, problem);

    const account = {
      email: input.email,
      displayName: input.displayName,
      disabled: input.status === "suspended",
      ...(input.password && { password: input.password }),
    };
    const uid = input.id
      ? (await auth.updateUser(input.id, account)).uid
      : (await auth.createUser(account)).uid;
    await auth.setCustomUserClaims(uid, { role: input.role });
    if (input.status === "suspended") await auth.revokeRefreshTokens(uid);

    const profile: UserProfile = {
      priceTier: 1,
      paymentTerms: "prepaid",
      creditLimit: 0,
      favoriteProductIds: [],
      createdAt: Date.now(),
      ...current,
      id: uid,
      role: input.role,
      status: input.status,
      displayName: input.displayName,
      email: input.email,
    };
    await db.doc(`users/${uid}`).set(profile);
    return Response.json({ id: uid });
  } catch (error) {
    if ((error as { code?: string }).code === "auth/email-already-exists") {
      return fail(409, "Ese correo ya pertenece a otra cuenta.");
    }
    console.error("Error al guardar el usuario", error);
    return fail(500, "No se pudo guardar el usuario.");
  }
}
