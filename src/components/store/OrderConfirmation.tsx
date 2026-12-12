"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/Icons";
import { PICKUP, taxLabel } from "@/lib/order-number";
import { PAYMENT_LABELS } from "@/lib/payments";
import { formatMoney } from "@/lib/pricing";
import type { Order } from "@/types";
import { useStore } from "./StoreProvider";

export function OrderConfirmation({ order, onClose }: { order: Order; onClose: () => void }) {
  const { settings } = useStore();
  const money = (amount: number) => formatMoney(amount, settings);
  const phone = (settings.alertsPhone || settings.phone).replace(/\D/g, "");
  const delivery = order.deliveryAddress === PICKUP ? PICKUP : `Entrega en ${order.deliveryAddress}`;
  const receipt = [
    `Pedido ${order.number}`,
    order.customerName,
    ...order.lines.map((l) => `${l.quantity} × ${l.name}: ${money(l.lineTotal)}`),
    `Envío: ${money(order.totals.shipping)}`,
    ...(order.totals.tax !== undefined ? [`${taxLabel(order.totals.taxIncluded)}: ${money(order.totals.tax)}`] : []),
    `Total: ${money(order.totals.total)}`,
    PAYMENT_LABELS[order.paymentMethod],
    delivery,
  ].join("\n");

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <CheckIcon size={48} className="mx-auto text-success" />
      <p className="mt-2 text-center text-sm text-muted">Tu número de orden</p>
      <p className="text-center text-2xl font-semibold tabular-nums">{order.number}</p>
      <p className="mt-1 text-center text-sm text-muted">Guárdalo para consultar el estado.</p>
      <ul className="mt-4 space-y-1 border-y border-hairline py-3 text-sm">
        {order.lines.map((line) => (
          <li key={line.productId} className="flex justify-between gap-3">
            <span>{line.quantity} × {line.name}</span>
            <span className="tabular-nums">{money(line.lineTotal)}</span>
          </li>
        ))}
        <li className="flex justify-between"><span>Envío</span><span className="tabular-nums">{money(order.totals.shipping)}</span></li>
        {order.totals.tax !== undefined && (
          <li className="flex justify-between"><span>{taxLabel(order.totals.taxIncluded)}</span><span className="tabular-nums">{money(order.totals.tax)}</span></li>
        )}
        <li className="flex justify-between text-base font-semibold"><span>Total</span><span className="tabular-nums">{money(order.totals.total)}</span></li>
      </ul>
      <p className="mt-3 text-sm">{PAYMENT_LABELS[order.paymentMethod]} · {delivery}</p>
      <div className="mt-4 flex flex-col gap-2">
        {phone && (
          <a className="btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/${phone}?text=${encodeURIComponent(receipt)}`}>
            Enviar comprobante por WhatsApp
          </a>
        )}
        <Link href="/pedido" className="btn-secondary" onClick={onClose}>Seguir mi pedido</Link>
      </div>
    </div>
  );
}
