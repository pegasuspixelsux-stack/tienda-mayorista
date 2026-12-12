"use client";

import { useState } from "react";
import { BoxIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { planSeed } from "@/lib/seed-inventory";
import { useAdmin } from "./AdminProvider";

/** Solo administradores: agrega el catálogo de ejemplo que falte. */
export function SeedInventory() {
  const { user } = useStore();
  const { products, categories, loadSeedInventory } = useAdmin();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (user?.role !== "admin") return null;
  const plan = planSeed(categories, products);

  async function load() {
    const question = `Se agregarán ${plan.products.length} productos ficticios y ${plan.categories.length} categorías. Serán visibles en la tienda. ¿Continuar?`;
    if (!confirm(question)) return;
    setBusy(true);
    setNote("");
    try {
      const added = await loadSeedInventory();
      setNote(`Inventario de ejemplo cargado: ${added} productos.`);
    } catch (error) {
      console.error(error);
      setNote("No se pudo cargar. Comprueba que las reglas de Firestore estén publicadas.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      {plan.products.length + plan.categories.length > 0 && (
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent" disabled={busy} onClick={() => void load()}>
          <BoxIcon size={18} />
          {busy ? "Cargando inventario…" : "Cargar inventario de ejemplo"}
        </button>
      )}
      {note && <p role="status" className="text-sm font-medium">{note}</p>}
    </div>
  );
}
