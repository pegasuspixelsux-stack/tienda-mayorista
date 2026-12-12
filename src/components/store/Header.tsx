"use client";

/** Fila 1: marca, buscador con escáner y carrito. Fila 2: estado del cliente. */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CartIcon, TruckIcon, UserIcon } from "@/components/Icons";
import { formatMoney } from "@/lib/pricing";
import { SearchBox } from "./SearchBox";
import { useStore } from "./StoreProvider";

export function Header() {
  const { user, tier, isDemo, isSample, cartCount, setCartOpen, settings } = useStore();
  const initials = settings.businessName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const wholesale = user?.role === "wholesale" && user.status === "active";
  // Transparente arriba; al desplazarse, cristal para que el contenido no tape el texto.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] ${scrolled ? "material border-hairline" : "border-transparent"}`}>
      <div className="mx-auto max-w-6xl px-3 py-2 md:px-4">
        <div className="flex items-center gap-2">
          <Link href="/" aria-label={`${settings.businessName}: inicio`} className="flex min-h-11 shrink-0 items-center gap-2">
            {settings.headerStyle === "logo" && settings.logoUrl ? (
              <Image src={settings.logoUrl} alt="" width={144} height={36} unoptimized className="h-9 w-auto max-w-28 object-contain md:max-w-44" />
            ) : (
              <>
            {settings.iconUrl ? (
              <Image src={settings.iconUrl} alt="" width={36} height={36} unoptimized className="size-9 rounded-xl object-cover" />
            ) : (
              <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white">{initials}</span>
            )}
            <span className="hidden font-semibold whitespace-nowrap md:block">{settings.siteTitle || settings.businessName}</span>
              </>
            )}
          </Link>
          <SearchBox />
          <Link href={user ? "/cuenta" : "/acceso"} className="btn-icon max-md:hidden" aria-label={user ? "Mi cuenta" : "Acceso mayorista"}>
            <UserIcon />
          </Link>
          <button type="button" className="btn-icon relative" aria-label={`Abrir carrito, ${cartCount} artículos`} onClick={() => setCartOpen(true)}>
            <CartIcon />
            <Badge count={cartCount} />
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 text-xs">
          {wholesale ? (
            <Link href="/cuenta" className="flex min-h-8 min-w-0 items-center gap-1">
              <span className="rounded-md bg-success/10 px-1.5 py-1 font-semibold text-success">
                Nivel Mayorista {tier} activo {tier > 1 ? "(Descuento aplicado)" : "(Precio de lista)"}
              </span>
            </Link>
          ) : (
            <Link href={user ? "/cuenta" : "/acceso"} className="flex min-h-8 min-w-0 items-center gap-1 font-medium">
              <span className="truncate">
                {user?.status === "suspended" ? "Cuenta suspendida · Precios Minorista" : "Precios Minorista · "}
                {user?.status !== "suspended" && <span className="text-accent">Acceso / Solicitar cuenta mayorista</span>}
              </span>
            </Link>
          )}
          <span className="flex shrink-0 items-center gap-1 text-muted tabular-nums">
            <TruckIcon size={16} />
            <span className="max-sm:sr-only">Envío</span>
            {settings.shippingFee > 0 ? formatMoney(settings.shippingFee, settings) : "gratis"}
          </span>
        </div>
      </div>
      {(isDemo || isSample) && (
        <p className="bg-surface px-4 py-0.5 text-center text-[11px] text-muted">
          {isDemo ? "Modo demostración: los datos solo se guardan en este navegador." : "Catálogo de muestra: aún no hay productos cargados."}
        </p>
      )}
    </header>
  );
}

export function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums">
      {count > 99 ? "99+" : count}
    </span>
  );
}
