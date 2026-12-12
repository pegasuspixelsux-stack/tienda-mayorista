"use client";

/** Los 5 niveles: nombre, descuento general, excepciones, simulador y clientes. */
import { useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { parseMoney } from "@/lib/csv";
import { formatMoney, priceAllTiers } from "@/lib/pricing";
import { parsePercent } from "@/lib/settings";
import { tierName } from "@/lib/tiers";
import { PRICE_TIERS, type Category, type PriceTier, type Product, type StoreSettings, type TierDiscounts } from "@/types";
import { useAdmin } from "./AdminProvider";

const DISCOUNT_TIERS = PRICE_TIERS.filter((t) => t > 1);
const message = (error: unknown) => (error instanceof Error ? error.message : "No se pudo guardar.");
type Notice = { ok: boolean; text: string } | null;

export function LevelsView() {
  const { status } = useStore();
  const { settings } = useAdmin();
  // Sin los ajustes reales se guardarían los de ejemplo encima.
  if (status !== "ready") return <p className="text-muted">Cargando niveles…</p>;
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Niveles de Precios</h1>
      <Levels initial={settings} />
      <Simulator />
      <CategoryDiscounts />
    </div>
  );
}

function Levels({ initial }: { initial: StoreSettings }) {
  const { settings, users, saveSettings } = useAdmin();
  const [names, setNames] = useState(() => Object.fromEntries(PRICE_TIERS.map((t) => [t, tierName(initial, t)])) as Record<PriceTier, string>);
  const [percents, setPercents] = useState(() => Object.fromEntries(PRICE_TIERS.map((t) => [t, String(initial.tierDiscounts[t])])) as Record<PriceTier, string>);
  const [notice, setNotice] = useState<Notice>(null);
  const wholesale = users.filter((u) => u.role === "wholesale");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const tierDiscounts = {} as TierDiscounts;
    for (const tier of PRICE_TIERS) {
      // El nivel 1 es el precio base.
      const percent = tier === 1 ? 0 : parsePercent(percents[tier]);
      if (percent === null) return setNotice({ ok: false, text: `Nivel ${tier}: usa un número entre 0 y 100.` });
      tierDiscounts[tier] = percent;
    }
    try {
      await saveSettings({ ...settings, tierDiscounts, tierNames: names });
      setNotice({ ok: true, text: "Niveles guardados." });
    } catch (error) {
      setNotice({ ok: false, text: message(error) });
    }
  }

  return (
    <form onSubmit={submit} aria-label="Niveles" className="space-y-2">
      <ul className="space-y-2">
        {PRICE_TIERS.map((tier) => {
          const count = wholesale.filter((u) => u.priceTier === tier).length;
          return (
            <li key={tier} className="flex flex-wrap items-end gap-2 rounded-card border border-hairline p-3 shadow-card">
              <label className="block min-w-40 flex-1 text-xs text-muted">Nivel {tier}
                <input className="field w-full font-medium text-ink" maxLength={40} aria-label={`Nombre del nivel ${tier}`} value={names[tier]}
                  onChange={(e) => { setNames({ ...names, [tier]: e.target.value }); setNotice(null); }} />
              </label>
              <label className="block w-24 text-xs text-muted">Descuento %
                <input className="field w-full text-center text-ink tabular-nums" inputMode="decimal" disabled={tier === 1} aria-label={`Descuento del nivel ${tier}`}
                  value={percents[tier]} onChange={(e) => { setPercents({ ...percents, [tier]: e.target.value }); setNotice(null); }} />
              </label>
              <p className="w-28 pb-2 text-right text-sm tabular-nums">{count} {count === 1 ? "cliente" : "clientes"}</p>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary">Guardar niveles</button>
        <Status notice={notice} />
      </div>
    </form>
  );
}

function Simulator() {
  const { products, categories, settings } = useAdmin();
  const [productId, setProductId] = useState("");
  const [price, setPrice] = useState("100.00");
  const chosen = products.find((p) => p.id === productId);
  const basePrice = chosen?.basePrice ?? parseMoney(price);
  const sample = chosen ?? ({ basePrice: basePrice ?? 0, categoryId: "" } as Product);

  return (
    <Group title="Simulador de precios">
      <div className="flex flex-wrap gap-2">
        <label className="min-w-40 flex-1 text-sm font-medium">Producto
          <select className="field mt-1 w-full" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Precio libre</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {!chosen && (
          <label className="w-32 text-sm font-medium">Precio base
            <input className="field mt-1 w-full tabular-nums" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
        )}
      </div>
      {basePrice === null ? <p className="text-sm text-danger">Precio no válido.</p> : (
        <ul aria-label="Precios simulados">
          {priceAllTiers(sample, { settings, categories }).map((result) => (
            <li key={result.tier} className="flex min-h-9 items-center justify-between gap-3 border-b border-hairline text-sm last:border-0">
              <span>Nivel {result.tier} · {tierName(settings, result.tier)}</span>
              <span className="tabular-nums">
                <span className="text-muted">−{result.discountPercent}%</span> <strong>{formatMoney(result.unitPrice, settings)}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">Usa los valores ya guardados, con las excepciones del producto y de su categoría.</p>
    </Group>
  );
}

function CategoryDiscounts() {
  const { categories } = useAdmin();
  return (
    <Group title="Excepciones por categoría (%)">
      <p className="text-xs text-muted">Vacío usa el porcentaje general. El ajuste de un producto manda sobre su categoría.</p>
      {categories.map((category) => <CategoryRow key={category.id} category={category} />)}
    </Group>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const { saveCategories } = useAdmin();
  const [values, setValues] = useState(
    () => Object.fromEntries(DISCOUNT_TIERS.map((t) => [t, String(category.tierDiscounts?.[t] ?? "")])) as Record<PriceTier, string>,
  );
  const [notice, setNotice] = useState<Notice>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const tierDiscounts: Category["tierDiscounts"] = {};
    for (const tier of DISCOUNT_TIERS) {
      if (!values[tier].trim()) continue;
      const percent = parsePercent(values[tier]);
      if (percent === null) return setNotice({ ok: false, text: `Nivel ${tier}: usa un número entre 0 y 100.` });
      tierDiscounts[tier] = percent;
    }
    try {
      await saveCategories([{ ...category, tierDiscounts }]);
      setNotice({ ok: true, text: "Guardado." });
    } catch (error) {
      setNotice({ ok: false, text: message(error) });
    }
  }

  return (
    <form onSubmit={submit} aria-label={category.name} className="border-t border-hairline pt-2">
      <p className="text-sm font-medium">{category.name}</p>
      <div className="mt-1 flex items-end gap-2">
        {DISCOUNT_TIERS.map((tier) => (
          <label key={tier} className="block min-w-0 flex-1 text-center text-xs text-muted">
            Nivel {tier}
            <input className="field w-full text-center text-ink tabular-nums" inputMode="decimal" placeholder="—" value={values[tier]}
              onChange={(e) => { setValues({ ...values, [tier]: e.target.value }); setNotice(null); }} />
          </label>
        ))}
        <button type="submit" className="btn-secondary">Guardar</button>
      </div>
      <Status notice={notice} />
    </form>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-hairline p-4 shadow-card">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Status({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p role="status" className={`text-sm font-medium ${notice.ok ? "text-success" : "text-danger"}`}>{notice.text}</p>;
}
