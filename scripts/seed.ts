/**
 * Carga los datos semilla en Firestore.
 *
 *   Emulador (todo: catálogo, cuentas demo, PIN y pedidos):
 *     FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     FIREBASE_PROJECT_ID=demo-tienda npm run seed
 *
 *   Proyecto real (solo comercio, categorías, productos y costos):
 *     npm run seed -- --project=<id-del-proyecto>
 *
 * En un proyecto real nunca se crean cuentas demo: sus credenciales son públicas.
 */

import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { seedCategories, seedProductCosts, seedProducts, seedSettings } from "../src/data/catalog";
import { buildSeedOrders } from "../src/data/orders";
import { hashPin } from "../src/lib/firebase-server/pin";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local: se usan las variables del entorno.
}

const DEMO_PASSWORD = "demo-1234";
const DEMO_PIN = "1234";

const firestoreEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const authEmulator = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
if (firestoreEmulator !== authEmulator) {
  throw new Error("Define los dos emuladores (Firestore y Auth) o ninguno.");
}
const emulated = firestoreEmulator;

const projectId = process.env.FIREBASE_PROJECT_ID;
const confirmed = process.argv.find((a) => a.startsWith("--project="))?.split("=")[1];
if (!projectId) throw new Error("Falta FIREBASE_PROJECT_ID.");
if (!emulated && confirmed !== projectId) {
  throw new Error(`Para escribir en un proyecto real añade --project=${projectId}`);
}

const { FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: privateKey } = process.env;
initializeApp({
  projectId,
  ...(!emulated && {
    credential:
      clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, "\n") })
        : applicationDefault(),
  }),
});

const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

async function write(entries: [path: string, data: object][]) {
  // Un lote de Firestore admite como máximo 500 escrituras.
  for (let i = 0; i < entries.length; i += 500) {
    const batch = db.batch();
    for (const [path, data] of entries.slice(i, i + 500)) batch.set(db.doc(path), data);
    await batch.commit();
  }
}

async function main() {
  await write([
    ["settings/store", seedSettings],
    ...seedCategories.map((c): [string, object] => [`categories/${c.id}`, c]),
    ...seedProducts.map((p): [string, object] => [`products/${p.id}`, p]),
    ...seedProducts.map((p): [string, object] => [`eanIndex/${p.ean13}`, { productId: p.id }]),
    ["counters/ean13", { last: seedProducts.length }],
    ...seedProductCosts.map((c): [string, object] => [`productCosts/${c.productId}`, c]),
  ]);
  console.log(`Catálogo: ${seedProducts.length} productos, ${seedCategories.length} categorías.`);

  if (!emulated) return;

  const pepper = process.env.PIN_PEPPER || "pepper-solo-para-emulador";
  const { users, orders, orderCosts } = buildSeedOrders(Date.now());
  const auth = getAuth();

  for (const user of users) {
    const account = {
      email: user.email,
      password: DEMO_PASSWORD,
      displayName: user.displayName,
      phoneNumber: user.phone,
    };
    try {
      await auth.createUser({ uid: user.id, ...account });
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/uid-already-exists") throw error;
      await auth.updateUser(user.id, account);
    }
    await auth.setCustomUserClaims(user.id, { role: user.role });
  }

  await write([
    ...users.map((u): [string, object] => [`users/${u.id}`, u]),
    ...users
      .filter((u) => u.role === "wholesale" && u.phone)
      .map((u): [string, object] => [
        `pinCredentials/${u.phone}`,
        {
          uid: u.id,
          ...hashPin(DEMO_PIN, pepper),
          failedAttempts: 0,
          lockedUntil: null,
          updatedAt: Date.now(),
        },
      ]),
    ...orders.map((o): [string, object] => [`orders/${o.id}`, o]),
    ...orderCosts.map((c): [string, object] => [`orderCosts/${c.orderId}`, c]),
  ]);
  console.log(`Demo: ${users.length} usuarios, ${orders.length} pedidos.`);
  console.log(`Contraseña: ${DEMO_PASSWORD} · PIN mayorista: ${DEMO_PIN}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
