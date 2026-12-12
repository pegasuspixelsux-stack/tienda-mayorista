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
import { doc, getDoc, setDoc } from "firebase/firestore";
import { seedUsers } from "@/data/catalog";
import type { UserProfile } from "@/types";
import { getFirebase, isFirebaseConfigured } from "./firebase";
import { readStored, writeStored } from "./storage";

export const DEMO_PASSWORD = "demo-1234";
export const DEMO_PIN = "1234";
export const DEMO_SESSION_KEY = "demo-session";
export const DEMO_USERS_KEY = "demo-users";
const NONE: UserProfile[] = [];

export const demoUsers = (registered: UserProfile[] = readStored(DEMO_USERS_KEY, NONE)) => [
  ...seedUsers,
  ...registered,
];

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
    if (!user || pin !== DEMO_PIN) throw new Error("Teléfono o PIN incorrecto.");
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
    writeStored(DEMO_SESSION_KEY, user.id);
    return;
  }
  await signInWithEmailAndPassword(getFirebase().auth, email, password);
}

export async function register(name: string, email: string, password: string) {
  if (!isFirebaseConfigured) {
    const normalized = email.toLowerCase();
    if (demoUsers().some((u) => u.email === normalized)) {
      throw new Error("Ese correo ya está registrado.");
    }
    const user = newProfile(`demo-${Date.now()}`, name, { email: normalized });
    writeStored(DEMO_USERS_KEY, [...readStored(DEMO_USERS_KEY, NONE), user]);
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
