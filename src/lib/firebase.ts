/**
 * SDK de cliente de Firebase (navegador).
 *
 * La inicialización es diferida: sin variables de entorno la app sigue
 * compilando y puede usar los datos semilla. Comprueba isFirebaseConfigured
 * antes de llamar a getFirebase().
 */

import { deleteApp, getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, initializeAuth, inMemoryPersistence, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

// Next.js solo sustituye las variables NEXT_PUBLIC_* si se leen de forma literal.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

interface FirebaseClient {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let client: FirebaseClient | null = null;

export function getFirebase(): FirebaseClient {
  if (client) return client;
  if (!isFirebaseConfigured) {
    throw new Error("Falta la configuración de Firebase. Copia .env.example a .env.local.");
  }

  const alreadyInitialized = getApps().some((a) => a.name === "[DEFAULT]");
  const app = alreadyInitialized ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  // Los emuladores solo se pueden conectar una vez (importa en recargas en caliente).
  if (!alreadyInitialized && process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true") {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  client = { app, auth, db };
  return client;
}

/** Sesión aparte y en memoria: comprueba credenciales sin tocar la actual. */
export async function withIsolatedSession<T>(run: (client: Omit<FirebaseClient, "app">) => Promise<T>) {
  const app = initializeApp(config, `check-${Date.now()}`);
  try {
    const auth = initializeAuth(app, { persistence: inMemoryPersistence });
    const db = getFirestore(app);
    if (process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true") {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
    return await run({ auth, db });
  } finally {
    await deleteApp(app);
  }
}
