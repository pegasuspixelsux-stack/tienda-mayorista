"use client";

/** Visitas a la ficha de un producto: una por producto y sesión del navegador. */
import { doc, increment, updateDoc } from "firebase/firestore";
import { DEMO_KEYS, NO_VIEWS } from "./demo-db";
import { getFirebase, isFirebaseConfigured } from "./firebase";
import { readStored, writeStored } from "./storage";

export function recordView(productId: string) {
  const key = `viewed:${productId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    return;
  }
  if (!isFirebaseConfigured) {
    const views = readStored(DEMO_KEYS.views, NO_VIEWS);
    writeStored(DEMO_KEYS.views, { ...views, [productId]: (views[productId] ?? 0) + 1 });
    return;
  }
  updateDoc(doc(getFirebase().db, "products", productId), { viewsCount: increment(1) }).catch((error) =>
    console.warn("No se registró la visita", error),
  );
}
