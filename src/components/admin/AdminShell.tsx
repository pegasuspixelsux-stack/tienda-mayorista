"use client";

/** Navegación del panel: lateral en escritorio, cabecera con menú en móvil. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  BoxIcon, CategoriesIcon, CloseIcon, HomeIcon, LayersIcon, LogoutIcon, MenuIcon,
  ReceiptIcon, SettingsIcon, ShieldIcon, UsersIcon,
} from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { canSee, isStaffRole, sectionOf, sectionsFor, STAFF_ROLE_LABELS, type Section } from "@/lib/permissions";
import { AdminProvider, useAdmin } from "./AdminProvider";
import { NewOrderAlert } from "./NewOrderAlert";

const ICONS: Record<Section, typeof BoxIcon> = {
  orders: ReceiptIcon,
  products: BoxIcon,
  categories: CategoriesIcon,
  customers: UsersIcon,
  levels: LayersIcon,
  team: ShieldIcon,
  settings: SettingsIcon,
};

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminProvider>
      <Frame>{children}</Frame>
    </AdminProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { isDemo } = useStore();
  const drawer = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const current = sectionsFor("admin").find((s) => s.id === sectionOf(path));
  // Next conserva la página oculta: el menú no debe seguir abierto.
  useLayoutEffect(() => () => drawer.current?.close(), []);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <header className="material sticky top-0 z-20 flex items-center gap-2 border-b border-hairline px-2 pt-[env(safe-area-inset-top)] md:hidden print:hidden">
        <button type="button" className="btn-icon relative" aria-label="Abrir menú" onClick={() => drawer.current?.showModal()}>
          <MenuIcon />
        </button>
        <p className="min-h-12 flex-1 content-center font-semibold">{current?.label ?? "Administración"}</p>
        <PendingBadge />
      </header>
      <dialog ref={drawer} aria-label="Menú del panel" onClick={(e) => e.target === e.currentTarget && drawer.current?.close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-surface p-0 text-ink backdrop:bg-black/30">
        <div className="flex h-full flex-col p-3">
          <div className="flex items-center justify-between">
            <p className="px-3 font-semibold">Administración</p>
            <button type="button" className="btn-icon" aria-label="Cerrar menú" onClick={() => drawer.current?.close()}><CloseIcon /></button>
          </div>
          <Menu onNavigate={() => drawer.current?.close()} />
        </div>
      </dialog>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-hairline bg-surface p-3 md:flex print:hidden">
        <p className="px-3 py-2 font-semibold">Administración</p>
        <Menu />
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-4 pb-10 md:px-8 print:p-0">
        {isDemo && (
          <p className="mb-3 rounded-lg bg-surface px-3 py-1 text-xs text-muted print:hidden">
            Modo demostración: los cambios solo se guardan en este navegador.
          </p>
        )}
        <Content>{children}</Content>
      </main>
    </div>
  );
}

function Content({ children }: { children: ReactNode }) {
  const { loading, failed } = useAdmin();
  const { user } = useStore();
  if (failed) return <p role="alert" className="text-danger">No se pudieron cargar los datos. Revisa los permisos y recarga.</p>;
  if (loading) return <p className="text-muted">Cargando datos…</p>;
  return (
    <>
      {user?.role !== "catalog" && <NewOrderAlert />}
      {children}
    </>
  );
}

function usePending() {
  const { orders } = useAdmin();
  const { user } = useStore();
  if (!user || !isStaffRole(user.role) || !canSee(user.role, "orders")) return 0;
  return orders.filter((o) => o.status === "pending_payment").length;
}

function PendingBadge() {
  const pending = usePending();
  if (pending === 0) return null;
  return (
    <Link href="/admin" className="mr-2 rounded-full bg-danger px-2 text-xs leading-6 font-semibold text-white tabular-nums">
      {pending} {pending === 1 ? "pendiente" : "pendientes"}
    </Link>
  );
}

function Menu({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const { user, logout } = useStore();
  const pending = usePending();
  const { requests } = useAdmin();
  if (!user || !isStaffRole(user.role)) return null;
  const active = sectionOf(path);
  const item =
    "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted hover:text-ink aria-[current=page]:bg-canvas aria-[current=page]:text-accent aria-[current=page]:shadow-card";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav aria-label="Administración" className="flex-1 space-y-0.5 overflow-y-auto">
        {sectionsFor(user.role).map(({ id, href, label }) => {
          const Icon = ICONS[id];
          return (
            <Link key={id} href={href} onClick={onNavigate} aria-current={active === id ? "page" : undefined} className={item}>
              <Icon size={20} />
              <span className="flex-1">{label}</span>
              {id === "customers" && requests.length > 0 && (
                <span aria-label={`${requests.length} solicitudes`} className="rounded-full bg-danger px-1.5 text-[11px] leading-5 font-semibold text-white tabular-nums">{requests.length}</span>
              )}
              {id === "orders" && pending > 0 && (
                <span aria-label={`${pending} pendientes`} className="rounded-full bg-danger px-1.5 text-[11px] leading-5 font-semibold text-white tabular-nums">{pending}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-hairline pt-2">
        <p className="truncate px-3 text-sm font-semibold">{user.displayName}</p>
        <p className="truncate px-3 pb-1 text-xs text-muted">{STAFF_ROLE_LABELS[user.role]}</p>
        <a href="/" target="_blank" rel="noopener" className={item}><HomeIcon size={20} />Ver Tienda</a>
        <button type="button" className={`${item} w-full`} onClick={() => void logout()}><LogoutIcon size={20} />Cerrar Sesión Admin</button>
      </div>
    </div>
  );
}
