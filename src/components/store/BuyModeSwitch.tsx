"use client";

/** Selector de modo de compra: invitado (precio público) o mayorista. */
import Link from "next/link";
import { useStore } from "./StoreProvider";

export function BuyModeSwitch({ className = "" }: { className?: string }) {
  const { user, tier, setAccess } = useStore();
  const wholesale = user?.role === "wholesale";
  const option = "flex min-h-9 flex-1 items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap";
  const selected = "bg-canvas shadow-card";

  return (
    <div role="group" aria-label="Modo de compra" className={`flex rounded-full bg-black/5 p-0.5 ${className}`}>
      {wholesale ? (
        <>
          <span className={`${option} text-muted`}>Invitado (Minorista)</span>
          <Link href="/cuenta" aria-current="true" className={`${option} ${selected} text-success`}>
            Mayorista · Nivel {tier}
          </Link>
        </>
      ) : (
        <>
          <span aria-current="true" className={`${option} ${selected}`}>Invitado (Minorista)</span>
          <button type="button" className={`${option} text-accent`} onClick={() => setAccess("pin")}>
            Mayorista
          </button>
        </>
      )}
    </div>
  );
}
