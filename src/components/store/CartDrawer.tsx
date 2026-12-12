"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckIcon, CloseIcon, TrashIcon } from "@/components/Icons";
import { formatMoney, type QuoteIssue } from "@/lib/pricing";
import type { Order, PaymentMethod } from "@/types";
import { ProductImage } from "./ProductImage";
import { QuantityControl } from "./QuantityControl";
import { useStore } from "./StoreProvider";

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  transfer: "Transferencia",
  cash_on_delivery: "Efectivo contra entrega",
  external_gateway: "Pago en línea",
};

// randomUUID solo existe en contextos seguros (no al probar por IP local).
const requestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function CartDrawer() {
  const { cartOpen, setCartOpen, cart, quote, products, settings, user, setQuantity, placeOrder, status, isSample } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const attempt = useRef("");
  const [placed, setPlaced] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const money = (amount: number) => formatMoney(amount, settings);

  useEffect(() => {
    if (cartOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [cartOpen]);

  const close = () => {
    setCartOpen(false);
    setPlaced(null);
    setError("");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError("");
    attempt.current ||= requestId();
    try {
      setPlaced(
        await placeOrder({
          requestId: attempt.current,
          paymentMethod: form.get("payment") as PaymentMethod,
          deliveryAddress: String(form.get("address")).trim(),
          notes: String(form.get("notes")).trim(),
        }),
      );
      attempt.current = "";
    } catch (cause) {
      // Se conserva el identificador: reintentar no duplica el pedido.
      setError(cause instanceof Error ? cause.message : "No se pudo crear el pedido.");
    } finally {
      setSending(false);
    }
  }

  function issueText(issue: QuoteIssue) {
    const name = "productId" in issue ? (products.find((p) => p.id === issue.productId)?.name ?? "Un producto") : "";
    switch (issue.code) {
      case "insufficient_stock": return `${name}: solo quedan ${issue.available}.`;
      case "unavailable": return `${name} ya no está disponible.`;
      case "below_wholesale_minimum": return `Faltan ${money(issue.minimum - issue.subtotal)} para el mínimo mayorista de ${money(issue.minimum)}.`;
      case "account_suspended": return "Tu cuenta está suspendida. Contacta al comercio.";
      case "invalid_quantity": return `${name}: cantidad no válida.`;
      case "empty_cart": return "";
    }
  }

  const methods = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).filter((m) => settings.paymentMethods[m]);

  return (
    <dialog ref={dialog} onClose={close} onClick={(e) => e.target === e.currentTarget && close()} aria-label="Carrito"
      className="drawer mr-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-canvas text-ink shadow-card">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-hairline px-4 py-2">
          <h2 className="text-lg font-semibold">{placed ? "Pedido enviado" : "Tu carrito"}</h2>
          <button type="button" className="btn-icon" aria-label="Cerrar carrito" onClick={close}><CloseIcon /></button>
        </div>

        {placed ? (
          <div className="p-6 text-center">
            <CheckIcon size={48} className="mx-auto text-success" />
            <p className="mt-3 text-lg font-semibold tabular-nums">{placed.number} · {money(placed.totals.total)}</p>
            <p className="mt-1 text-sm text-muted">Quedó como pendiente. Puedes seguirlo en tu cuenta.</p>
            <div className="mt-4 flex flex-col items-center gap-2">
              <Link href="/cuenta" className="btn-primary" onClick={close}>Ver mis pedidos</Link>
              {settings.alertsPhone && (
                <a className="btn-secondary" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${settings.alertsPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Nuevo pedido ${placed.number} por ${money(placed.totals.total)}`)}`}>
                  Avisar al comercio por WhatsApp
                </a>
              )}
            </div>
          </div>
        ) : cart.length === 0 ? (
          <p className="p-8 text-center text-muted">Tu carrito está vacío.</p>
        ) : status !== "ready" ? (
          <p className="p-8 text-center text-muted">Cargando precios…</p>
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <ul>
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                const line = quote.lines.find((l) => l.productId === item.productId);
                return (
                  <li key={item.productId} className="flex gap-3 border-b border-hairline py-3">
                    {product && line ? (
                      <>
                        <ProductImage product={product} size={160} className="w-16 shrink-0 self-start" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{product.name}</p>
                          <p className="text-xs text-muted tabular-nums">{money(line.unitPrice)} × {line.quantity}</p>
                          <div className="mt-2 flex items-center justify-between gap-3">
                            <div className="w-36"><QuantityControl product={product} /></div>
                            <p className="font-semibold tabular-nums">{money(line.lineTotal)}</p>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="flex-1 self-center text-sm text-muted">Producto no disponible</p>
                        <button type="button" className="btn-icon" aria-label="Quitar" onClick={() => setQuantity(item.productId, 0)}>
                          <TrashIcon size={18} />
                        </button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>

            <dl className="space-y-1 py-4 text-sm tabular-nums">
              <Row label="Precio de lista" value={money(quote.totals.listSubtotal)} />
              {quote.totals.savings > 0 && (
                <Row label={`Ahorro Nivel ${quote.tier}`} value={`−${money(quote.totals.savings)}`} className="font-semibold text-success" />
              )}
              <Row label="Envío" value={money(quote.totals.shipping)} />
              <Row label="Total" value={money(quote.totals.total)} className="pt-1 text-lg font-semibold" />
            </dl>

            {quote.issues.length > 0 && (
              <ul role="alert" className="mb-3 space-y-1 rounded-xl bg-surface p-3 text-sm text-warning">
                {quote.issues.map((issue, i) => <li key={i}>{issueText(issue)}</li>)}
              </ul>
            )}

            {user ? (
              <form key={user.id} onSubmit={submit} className="space-y-3">
                <label className="block text-sm font-medium">
                  Dirección de entrega
                  <input name="address" required maxLength={300} defaultValue={user.address} className="field mt-1 w-full" />
                </label>
                <label className="block text-sm font-medium">
                  Notas de entrega
                  <textarea name="notes" rows={2} maxLength={500} className="field mt-1 w-full py-2" />
                </label>
                <label className="block text-sm font-medium">
                  Forma de pago
                  <select name="payment" className="field mt-1 w-full">
                    {methods.map((m) => <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>)}
                  </select>
                </label>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                {isSample && <p className="text-sm text-warning">Catálogo de muestra: aún no se pueden hacer pedidos.</p>}
                <button type="submit" className="btn-primary w-full" disabled={sending || isSample || settings.maintenance || quote.issues.length > 0}>
                  {sending ? "Enviando…" : `Confirmar pedido · ${money(quote.totals.total)}`}
                </button>
              </form>
            ) : (
              <Link href="/acceso" className="btn-primary w-full" onClick={close}>Inicia sesión para confirmar</Link>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}

function Row({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`flex justify-between ${className}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
