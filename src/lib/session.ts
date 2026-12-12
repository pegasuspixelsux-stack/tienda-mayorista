"use client";

/**
 * Acceso de clientes. Con Firebase usa Authentication; sin él, un modo
 * demostración que solo vive en este navegador.
 */
import {
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import type { UserProfile } from "@/types";
import { DEMO_KEYS, demoUserList, NO_PINS, NO_USERS } from "./demo-db";
import { getFirebase, isFirebaseConfigured, withIsolatedSession } from "./firebase";
import { isActiveStaff, isStaffRole } from "./permissions";
import { readStored, writeStored } from "./storage";

export const DEMO_PASSWORD = "demo-1234";
export const DEMO_PIN = "1234";
export const DEMO_ADMIN_EMAIL = "admin@demo.example";
export const NOT_ADMIN = "Cuenta sin permisos de administración.";
export const DEMO_SESSION_KEY = "demo-session";
const demoUsers = () => demoUserList(readStored(DEMO_KEYS.users, NO_USERS));

export async function signInWithPin(phone: string, pin: string) {
  if (!isFirebaseConfigured) {
    const user = demoUsers().find((u) => u.phone === phone && u.role === "wholesale");
    const expected = user && (readStored(DEMO_KEYS.pins, NO_PINS)[user.id] ?? DEMO_PIN);
    if (!user || pin !== expected) throw new Error("Teléfono o PIN incorrecto.");
    if (user.status !== "active") throw new Error("La cuenta está suspendida.");
    writeStored(DEMO_SESSION_KEY, user.id);
    return;
  }
  const response = await fetch("/api/auth/pin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, pin }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "No se pudo iniciar sesión.");
  await signInWithCustomToken(getFirebase().auth, data.token);
}

/** Solo personal del comercio. Si la cuenta no lo es, la sesión actual no cambia. */
export async function signInAdmin(email: string, password: string) {
  if (!isFirebaseConfigured) {
    const user = demoUsers().find((u) => u.email === email.toLowerCase());
    if (!user || password !== DEMO_PASSWORD) throw new Error("Correo o contraseña incorrectos.");
    if (!isActiveStaff(user)) throw new Error(NOT_ADMIN);
    const others = readStored(DEMO_KEYS.users, NO_USERS).filter((u) => u.id !== user.id);
    writeStored(DEMO_KEYS.users, [...others, { ...user, lastLoginAt: Date.now() }]);
    writeStored(DEMO_SESSION_KEY, user.id);
    return;
  }
  const allowed = await withIsolatedSession(async ({ auth, db }) => {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    // El claim lo exigen las reglas; el documento refleja el rol y el estado.
    if (!isStaffRole((await user.getIdTokenResult()).claims.role)) return false;
    const profile = (await getDoc(doc(db, "users", user.uid))).data() as UserProfile | undefined;
    return isActiveStaff(profile ?? null);
  });
  if (!allowed) throw new Error(NOT_ADMIN);
  const { auth, db } = getFirebase();
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  await updateDoc(doc(db, "users", user.uid), { lastLoginAt: Date.now() }).catch(console.warn);
}

export async function signOut() {
  if (!isFirebaseConfigured) writeStored(DEMO_SESSION_KEY, null);
  else await firebaseSignOut(getFirebase().auth);
}

/** Mensajes comprensibles para los errores de Firebase Auth. */
export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string }).code;
  if (code === "auth/invalid-credential") return "Correo o contraseña incorrectos.";
  if (code === "auth/too-many-requests") return "Demasiados intentos. Espera unos minutos.";
  if (code) return "No se pudo completar el acceso. Inténtalo de nuevo.";
  return error instanceof Error ? error.message : "No se pudo completar el acceso.";
}
