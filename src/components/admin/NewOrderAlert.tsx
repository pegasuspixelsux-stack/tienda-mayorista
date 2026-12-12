"use client";

/** Aviso de pedidos que entran mientras el panel está abierto; sonido opcional. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/pricing";
import { useStored } from "@/lib/storage";
import { useAdmin } from "./AdminProvider";

function beep(context: AudioContext) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.15, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.5);
}

export function NewOrderAlert() {
  const { orders, loading, settings } = useAdmin();
  const [sound, setSound] = useStored("admin-order-sound", false);
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const announced = useRef(0);

  // Lo que ya existía al abrir el panel no se anuncia.
  if (!loading && !seen) setSeen(new Set(orders.map((o) => o.id)));
  const fresh = seen ? orders.filter((o) => !seen.has(o.id)) : [];

  useEffect(() => {
    if (sound && fresh.length > announced.current) {
      audio.current ??= new AudioContext();
      void audio.current.resume().then(() => beep(audio.current!));
    }
    announced.current = fresh.length;
  }, [fresh.length, sound]);

  function toggle(on: boolean) {
    setSound(on);
    // El navegador solo permite audio tras un gesto del usuario.
    if (on) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
  }

  return (
    <div className="mb-3 space-y-2 print:hidden">
      <label className="flex min-h-9 w-fit items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={sound} onChange={(e) => toggle(e.target.checked)} />
        Sonido al llegar un pedido
      </label>
      {fresh.length > 0 && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-success/10 p-3 text-sm">
          <Link href={`/admin/pedidos/${fresh[0].id}`} className="font-semibold text-success">
            {fresh.length === 1 ? "Pedido nuevo" : `${fresh.length} pedidos nuevos`} · {fresh[0].number} · {fresh[0].customerName} · {formatMoney(fresh[0].totals.total, settings)}
          </Link>
          <button type="button" className="btn-secondary bg-canvas" onClick={() => setSeen(new Set(orders.map((o) => o.id)))}>Entendido</button>
        </div>
      )}
    </div>
  );
}
