"use client";

/** Acceso solo para admin y navegación: lateral en escritorio, inferior en móvil. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { BoxIcon, ChartIcon, HomeIcon, LogoutIcon, ReceiptIcon, SettingsIcon, UsersIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { AdminProvider, useAdmin } from "./AdminProvider";

const MODULES = [
  { href: "/admin/pedidos", label: "Pedidos", Icon: ReceiptIcon },
  { href: "/admin/productos", label: "Productos", Icon: BoxIcon },
  { href: "/admin/usuarios", label: "Clientes", Icon: UsersIcon },
  { href: "/admin/analitica", label: "Analítica", Icon: ChartIcon },
  { href: "/admin/configuracion", label: "Ajustes", Icon: SettingsIcon },
];

const noSubscription = () => () => {};

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, sessionReady, logout, isDemo } = useStore();
  // Nada del panel se renderiza en el servidor: evita desajustes de hidratación.
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);

  if (!mounted || !sessionReady) return <p className="p-10 text-center text-muted">Cargando…</p>;
  if (user?.role !== "admin" || user.status !== "active") {
    return (
      <main className="mx-auto max-w-sm p-10 text-center">
        <h1 className="text-xl font-semibold">Panel de administración</h1>
        <p className="mt-1 text-sm text-muted">
          {user ? "Tu cuenta no tiene permisos." : "Entra con una cuenta de administración."}
        </p>
        {isDemo && <p className="mt-1 text-xs text-muted">Demo: admin@demo.example · demo-1234</p>}
        <div className="mt-4 flex justify-center gap-2">
          {user ? (
            <button type="button" className="btn-primary" onClick={() => void logout()}>Cambiar de cuenta</button>
          ) : (
            <Link href="/acceso" className="btn-primary">Entrar</Link>
          )}
          <Link href="/" className="btn-secondary">Tienda</Link>
        </div>
      </main>
    );
  }

  return (
    <AdminProvider>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <Navigation />
        <main className="min-w-0 flex-1 px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-10 print:p-0">
          {isDemo && (
            <p className="mb-3 rounded-lg bg-surface px-3 py-1 text-xs text-muted print:hidden">
              Modo demostración: los cambios solo se guardan en este navegador.
            </p>
          )}
          <Content>{children}</Content>
        </main>
      </div>
    </AdminProvider>
  );
}

function Content({ children }: { children: ReactNode }) {
  const { loading, failed } = useAdmin();
  if (failed) return <p role="alert" className="text-danger">No se pudieron cargar los datos. Revisa los permisos y recarga.</p>;
  if (loading) return <p className="text-muted">Cargando datos…</p>;
  return children;
}

function Navigation() {
  const pathname = usePathname();
  const { logout } = useStore();
  const item =
    "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted aria-[current=page]:text-accent md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-sm md:aria-[current=page]:bg-canvas";

  return (
    <nav aria-label="Administración" className="material fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-hairline pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:bg-surface md:p-3 print:hidden">
      <p className="hidden px-3 py-2 font-semibold md:block">Administración</p>
      {MODULES.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined} className={`${item} min-h-14 md:min-h-11`}>
          <Icon size={22} />
          {label}
        </Link>
      ))}
      <div className="mt-auto hidden md:block">
        <Link href="/" className={`${item} min-h-11`}><HomeIcon size={22} />Ver tienda</Link>
        <button type="button" className={`${item} min-h-11 w-full`} onClick={() => void logout()}><LogoutIcon size={22} />Salir</button>
      </div>
    </nav>
  );
}
