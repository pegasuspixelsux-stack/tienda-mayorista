"use client";

import Link from "next/link";
import { LogoutIcon } from "@/components/Icons";
import { homeFor, isStaffRole } from "@/lib/permissions";
import { formatMoney } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, type PaymentTerms } from "@/types";
import { ProductCard } from "./ProductCard";
import { useStore } from "./StoreProvider";

const TERMS: Record<PaymentTerms, string> = {
  prepaid: "Pago anticipado",
  net_7: "Crédito 7 días",
  net_15: "Crédito 15 días",
  net_30: "Crédito 30 días",
};

export function AccountView() {
  const { user, sessionReady, orders, tier, products, settings, quantityOf, setQuantities, setCartOpen, logout } = useStore();

  if (!sessionReady) return <p className="py-10 text-center text-muted">Cargando…</p>;
  if (!user) {
    return (
      <div className="py-10 text-center">
        <p className="text-muted">Para comprar no necesitas cuenta.</p>
        <div className="mt-3 flex flex-col items-center gap-2">
          <Link href="/pedido" className="btn-primary">Seguir mi pedido</Link>
          <Link href="/acceso" className="btn-secondary">Acceso / Solicitar cuenta mayorista</Link>
        </div>
      </div>
    );
  }

  const favorites = products.filter((p) => user.favoriteProductIds.includes(p.id));
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" });

  function addAllFavorites() {
    // Una unidad de cada favorito que aún no esté en el carrito.
    setQuantities(favorites.filter((p) => quantityOf(p.id) === 0).map((p) => ({ productId: p.id, quantity: 1 })));
    setCartOpen(true);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-card bg-surface p-4">
        <h1 className="text-xl font-semibold">{user.businessName ?? user.displayName}</h1>
        <p className="text-sm text-muted">
          {user.role === "wholesale" ? "Cliente mayorista" : "Cliente minorista"} · Nivel {tier}
          {user.status === "suspended" && " · Cuenta suspendida"}
        </p>
        {user.role === "wholesale" && (
          <p className="mt-1 text-sm tabular-nums">
            {TERMS[user.paymentTerms]} · Límite {formatMoney(user.creditLimit, settings)}
          </p>
        )}
        {isStaffRole(user.role) && (
          <Link href={homeFor(user.role)} className="btn-primary mt-3 mr-2">Panel de administración</Link>
        )}
        <button type="button" className="btn-secondary mt-3 bg-canvas" onClick={() => void logout()}>
          <LogoutIcon size={18} />
          Cerrar sesión
        </button>
      </section>

      <section id="favoritos" className="scroll-mt-28">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Compra rápida</h2>
          {favorites.length > 0 && (
            <button type="button" className="btn-primary" onClick={addAllFavorites}>Agregar favoritos</button>
          )}
        </div>
        {favorites.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Marca productos con el corazón para pedirlos desde aquí.</p>
        ) : (
          <ul className="mt-2 grid gap-2.5 md:grid-cols-3">
            {favorites.map((p) => <ProductCard key={p.id} product={p} layout="list" />)}
          </ul>
        )}
      </section>

      <section id="pedidos" className="scroll-mt-28">
        <h2 className="text-lg font-semibold">Mis pedidos</h2>
        {orders.length === 0 && <p className="mt-2 text-sm text-muted">Aún no tienes pedidos.</p>}
        <ul className="mt-2 space-y-2">
          {orders.map((order) => (
            <li key={order.id} className="rounded-card border border-hairline px-4">
              <details>
                <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-3">
                  <span>
                    <span className="block font-semibold tabular-nums">{order.number}</span>
                    <span className="block text-xs text-muted">{date.format(order.createdAt)} · {ORDER_STATUS_LABELS[order.status]}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(order.totals.total, settings)}</span>
                </summary>
                <ul className="space-y-1 border-t border-hairline py-3 text-sm">
                  {order.lines.map((line) => (
                    <li key={line.productId} className="flex justify-between gap-3">
                      <span>{line.quantity} × {line.name}</span>
                      <span className="tabular-nums">{formatMoney(line.lineTotal, settings)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
