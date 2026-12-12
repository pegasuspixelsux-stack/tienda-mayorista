"use client";

/** Pie de la tienda: volver arriba, accesos directos y entrada a administración. */
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ExpressScan, type ScanState } from "@/components/home/ExpressScan";
import { LockIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";

const noSubscription = () => () => {};
const itemClass = "flex min-h-11 items-center text-left text-sm text-muted hover:text-ink md:min-h-8";

export function Footer() {
  const { settings } = useStore();
  const [scan, setScan] = useState<ScanState>({ open: false });
  // El año se conoce en el navegador, no al prerenderizar.
  const year = useSyncExternalStore(noSubscription, () => new Date().getFullYear(), () => null);
  const phone = settings.phone.replace(/\D/g, "");

  return (
    <footer className="border-t border-hairline pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 print:hidden">
      <button type="button" className="min-h-11 w-full bg-[#F5F5F7] text-sm font-medium hover:bg-[#EBEBF0]"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
        Volver arriba
      </button>

      <nav aria-label="Accesos directos" className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-4 px-4 py-5 md:grid-cols-3">
        <Column title="Explorar">
          <Link href="/" className={itemClass}>Inicio</Link>
          <Link href="/?ver=ofertas" className={itemClass}>Ofertas del Día</Link>
          <Link href="/#mas-vendidos" className={itemClass}>Más Vendidos</Link>
          <Link href="/categorias" className={itemClass}>Todas las Categorías</Link>
        </Column>
        <Column title="Mi Cuenta">
          <Link href="/pedido" className={itemClass}>Seguir mi pedido</Link>
          <Link href="/cuenta#favoritos" className={itemClass}>Listas de Favoritos</Link>
          <button type="button" className={itemClass} onClick={() => setScan({ open: true })}>Escáner Rápido EAN-13</button>
          <Link href="/acceso" className={itemClass}>Acceso Mayorista (PIN)</Link>
          <Link href="/acceso?tab=solicitar" className={itemClass}>Solicitar Cuenta Mayorista</Link>
        </Column>
        <Column title="Atención y Pedidos">
          <Link href="/ayuda#horarios" className={itemClass}>Horarios de entrega</Link>
          <Link href="/ayuda#condiciones" className={itemClass}>Condiciones de compra</Link>
          {phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className={itemClass}>Contacto por WhatsApp</a>}
        </Column>
      </nav>

      <div className="border-t border-hairline">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-xs text-muted">
          <p>© {year} {settings.businessName}</p>
          <Link href="/admin/login" className="flex min-h-11 items-center gap-1.5 hover:text-ink">
            <LockIcon size={14} />
            Administración
          </Link>
        </div>
      </div>

      <ExpressScan state={scan} onChange={setScan} />
    </footer>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </div>
  );
}
