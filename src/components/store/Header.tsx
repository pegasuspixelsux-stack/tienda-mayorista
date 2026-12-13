"use client";

/** Marca, modo de compra y carrito; el buscador baja a una segunda fila salvo en escritorio. */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CartIcon, UserIcon } from "@/components/Icons";
import { BuyModeSwitch } from "./BuyModeSwitch";
import { SearchBox } from "./SearchBox";
import { useStore } from "./StoreProvider";

export function Header() {
  const { user, isDemo, isSample, cartCount, setCartOpen, settings } = useStore();
  const initials = settings.businessName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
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
      <div className="mx-auto max-w-6xl px-4 py-3 md:px-8">
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <Link href="/" aria-label={`${settings.businessName}: inicio`} className="flex min-h-11 min-w-0 items-center gap-2">
            {settings.headerStyle === "logo" && settings.logoUrl ? (
              <Image src={settings.logoUrl} alt="" width={144} height={36} unoptimized className="h-9 w-auto max-w-full min-w-0 object-contain object-left md:max-w-44" />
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
          <div className="order-last flex w-full lg:order-none lg:mx-4 lg:w-auto lg:flex-1">
            <SearchBox />
          </div>
          <BuyModeSwitch className="ml-auto shrink-0" />
          <Link href={user ? "/cuenta" : "/acceso"} className="btn-icon max-md:hidden" aria-label={user ? "Mi cuenta" : "Acceso mayorista"}>
            <UserIcon />
          </Link>
          <button type="button" className="btn-icon relative shrink-0" aria-label={`Abrir carrito, ${cartCount} artículos`} onClick={() => setCartOpen(true)}>
            <CartIcon />
            <Badge count={cartCount} />
          </button>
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
