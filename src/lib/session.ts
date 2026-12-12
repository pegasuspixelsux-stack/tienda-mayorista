"use client";

/**
 * Acceso de clientes. Con Firebase usa Authentication; sin él, un modo
 * demostración que solo vive en este navegador.
 */
import {
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut as firebaseSignOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import type { UserProfile } from "@/types";
import { DEMO_KEYS, demoUserList, NO_PINS, NO_USERS } from "./demo-db";
import { getFirebase, isFirebaseConfigured, withIsolatedSession } from "./firebase";
import { isActiveStaff, isStaffRole } from "./permissions";
import { readStored, writeStored } from "./storage";

export const DEMO_PASSWORD = "demo-1234";
export const DEMO_PIN = "1234";
export const DEMO_ADMIN_EMAIL = "admin@demo.example";
export const NOT_ADMIN = "Cuenta sin permisos de administración.";
const ADMIN_ONLY_PANEL = "Esta cuenta es de administración: entra desde /admin/login.";
export const DEMO_SESSION_KEY = "demo-session";
const demoUsers = () => demoUserList(readStored(DEMO_KEYS.users, NO_USERS));

function newProfile(id: string, displayName: string, contact: Partial<UserProfile>): UserProfile {
  return {
    id,
    role: "retail",
    status: "active",
    priceTier: 1,
    displayName,
    ...contact,
    paymentTerms: "prepaid",
    creditLimit: 0,
    favoriteProductIds: [],
    createdAt: Date.now(),
  };
}

/** Crea users/{uid} como minorista si aún no existe. */
async function ensureProfile(user: User, displayName: string) {
  const ref = doc(getFirebase().db, "users", user.uid);
  if ((await getDoc(ref)).exists()) return;
  await setDoc(
    ref,
    newProfile(user.uid, displayName, {
      ...(user.email && { email: user.email }),
      ...(user.phoneNumber && { phone: user.phoneNumber }),
    }),
  );
}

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

export async function signInWithEmail(email: string, password: string) {
  if (!isFirebaseConfigured) {
    const user = demoUsers().find((u) => u.email === email.toLowerCase());
    if (!user || password !== DEMO_PASSWORD) throw new Error("Correo o contraseña incorrectos.");
    if (isStaffRole(user.role)) throw new Error(ADMIN_ONLY_PANEL);
    writeStored(DEMO_SESSION_KEY, user.id);
    return;
  }
  const { auth } = getFirebase();
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  if (isStaffRole((await user.getIdTokenResult()).claims.role)) {
    await firebaseSignOut(auth);
    throw new Error(ADMIN_ONLY_PANEL);
  }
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

export async function register(name: string, email: string, password: string) {
  if (!isFirebaseConfigured) {
    const normalized = email.toLowerCase();
    if (demoUsers().some((u) => u.email === normalized)) {
      throw new Error("Ese correo ya está registrado.");
    }
    const user = newProfile(`demo-${Date.now()}`, name, { email: normalized });
    writeStored(DEMO_KEYS.users, [...readStored(DEMO_KEYS.users, NO_USERS), user]);
    writeStored(DEMO_SESSION_KEY, user.id);
    return;
  }
  const { user } = await createUserWithEmailAndPassword(getFirebase().auth, email, password);
  await updateProfile(user, { displayName: name });
  await ensureProfile(user, name);
}

let recaptcha: RecaptchaVerifier | null = null;

/** Envía el SMS. Solo con Firebase real. */
export async function sendPhoneCode(phone: string, container: HTMLElement) {
  const { auth } = getFirebase();
  recaptcha?.clear();
  const slot = document.createElement("div");
  container.replaceChildren(slot);
  recaptcha = new RecaptchaVerifier(auth, slot, { size: "invisible" });
  return signInWithPhoneNumber(auth, phone, recaptcha);
}

export async function confirmPhoneCode(
  confirmation: ConfirmationResult,
  code: string,
  name: string,
) {
  const { user } = await confirmation.confirm(code);
  await ensureProfile(user, name || user.phoneNumber || "Cliente");
}

export async function signOut() {
  if (!isFirebaseConfigured) writeStored(DEMO_SESSION_KEY, null);
  else await firebaseSignOut(getFirebase().auth);
}

/** Mensajes comprensibles para los errores de Firebase Auth. */
export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string }).code;
  if (code === "auth/invalid-credential") return "Correo o contraseña incorrectos.";
  if (code === "auth/email-already-in-use") return "Ese correo ya está registrado.";
  if (code === "auth/weak-password") return "La contraseña debe tener al menos 6 caracteres.";
  if (code === "auth/invalid-verification-code") return "El código no es correcto.";
  if (code === "auth/too-many-requests") return "Demasiados intentos. Espera unos minutos.";
  if (code) return "No se pudo completar el acceso. Inténtalo de nuevo.";
  return error instanceof Error ? error.message : "No se pudo completar el acceso.";
}
