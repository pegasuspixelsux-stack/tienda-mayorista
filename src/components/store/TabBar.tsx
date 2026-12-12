"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CartIcon, CategoriesIcon, HomeIcon, UserIcon } from "@/components/Icons";
import { Badge } from "./Header";
import { useStore } from "./StoreProvider";

const itemClass =
  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted aria-[current=page]:text-accent";

export function TabBar() {
  const pathname = usePathname();
  const { cartCount, setCartOpen } = useStore();
  const link = (href: string, label: string, Icon: typeof HomeIcon, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={itemClass}>
      <Icon />
      {label}
    </Link>
  );

  return (
    <nav aria-label="Principal" className="material fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-hairline pb-[env(safe-area-inset-bottom)] md:hidden">
      {link("/", "Inicio", HomeIcon, pathname === "/")}
      {link("/categorias", "Categorías", CategoriesIcon, pathname.startsWith("/categorias"))}
      <button type="button" className={itemClass} onClick={() => setCartOpen(true)} aria-label={`Carrito, ${cartCount} artículos`}>
        <span className="relative px-3">
          <CartIcon />
          <span className="absolute -top-2 right-0"><Badge count={cartCount} /></span>
        </span>
        Carrito
      </button>
      {link("/cuenta", "Cuenta", UserIcon, pathname === "/cuenta" || pathname === "/acceso")}
    </nav>
  );
}
