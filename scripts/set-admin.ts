/**
 * Convierte en administrador una cuenta ya registrada:
 *   npx tsx scripts/set-admin.ts correo@ejemplo.com
 * Requiere las credenciales de servidor en .env.local.
 */

import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local: se usan las variables del entorno.
}

const email = process.argv[2];
const {
  FIREBASE_PROJECT_ID: projectId,
  FIREBASE_CLIENT_EMAIL: clientEmail,
  FIREBASE_PRIVATE_KEY: privateKey,
} = process.env;

async function main() {
  if (!email || !projectId) {
    throw new Error("Uso: npx tsx scripts/set-admin.ts <correo> (con FIREBASE_PROJECT_ID).");
  }
  initializeApp({
    projectId,
    credential:
      clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, "\n") })
        : applicationDefault(),
  });

  const account = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(account.uid, { role: "admin" });
  await getFirestore().doc(`users/${account.uid}`).set(
    {
      id: account.uid,
      role: "admin",
      status: "active",
      priceTier: 1,
      displayName: account.displayName ?? email,
      email,
      paymentTerms: "prepaid",
      creditLimit: 0,
      favoriteProductIds: [],
      createdAt: Date.now(),
    },
    { merge: true },
  );
  console.log(`${email} ahora es administrador. Debe volver a iniciar sesión.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
