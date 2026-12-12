"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CartIcon, ChevronDownIcon, UserIcon } from "@/components/Icons";
import { SearchBox } from "./SearchBox";
import { useStore } from "./StoreProvider";

export function Header() {
  const { categories, user, tier, isDemo, cartCount, setCartOpen, settings } = useStore();
  const router = useRouter();

  return (
    <header className="material sticky top-0 z-20 border-b border-hairline pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-6xl px-4 py-2">
        <div className="flex items-center gap-2">
          <Link href="/" className="hidden text-base font-semibold whitespace-nowrap md:block">
            {settings.businessName}
          </Link>
          <SearchBox />
          <Link href="/cuenta" className="btn-icon max-md:hidden" aria-label="Mi cuenta">
            <UserIcon />
          </Link>
          <button type="button" className="btn-icon relative max-md:hidden" aria-label={`Carrito, ${cartCount} artículos`} onClick={() => setCartOpen(true)}>
            <CartIcon />
            <Badge count={cartCount} />
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          <label className="relative inline-flex items-center">
            <span className="sr-only">Categoría</span>
            <select value="" onChange={(e) => router.push(e.target.value)} className="min-h-8 appearance-none bg-transparent pr-5 font-medium">
              <option value="" disabled>Categorías</option>
              <option value="/">Todo el catálogo</option>
              {categories.map((c) => (
                <option key={c.id} value={`/categorias/${c.slug}`}>{c.name}</option>
              ))}
            </select>
            <ChevronDownIcon size={14} className="pointer-events-none absolute right-0" />
          </label>
          <Link href={user ? "/cuenta" : "/acceso"} className="flex min-h-8 min-w-0 items-center gap-1 text-muted">
            <span className="truncate">{user ? (user.businessName ?? user.displayName) : "Precio público · Entrar"}</span>
            {user && <span className="rounded-md bg-ink px-1.5 py-0.5 font-semibold whitespace-nowrap text-white">Nivel {tier}</span>}
          </Link>
        </div>
      </div>
      {isDemo && (
        <p className="bg-surface px-4 py-1 text-center text-xs text-muted">
          Modo demostración: los datos solo se guardan en este navegador.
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
