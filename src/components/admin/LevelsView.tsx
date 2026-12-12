"use client";

/** Los 5 niveles: nombre, porcentaje de descuento y clientes en cada uno. */
import { useState, type FormEvent } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { parsePercent } from "@/lib/settings";
import { tierName } from "@/lib/tiers";
import { PRICE_TIERS, type PriceTier, type StoreSettings, type TierDiscounts } from "@/types";
import { useAdmin } from "./AdminProvider";

const message = (error: unknown) => (error instanceof Error ? error.message : "No se pudo guardar.");
type Notice = { ok: boolean; text: string } | null;

export function LevelsView() {
  const { status } = useStore();
  const { settings } = useAdmin();
  // Sin los ajustes reales se guardarían los de ejemplo encima.
  if (status !== "ready") return <p className="text-muted">Cargando niveles…</p>;
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Niveles de Descuento</h1>
      <p className="text-sm text-muted">El Nivel 1 es el precio público. Los demás restan su porcentaje.</p>
      <Levels initial={settings} />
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

function Status({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p role="status" className={`text-sm font-medium ${notice.ok ? "text-success" : "text-danger"}`}>{notice.text}</p>;
}
