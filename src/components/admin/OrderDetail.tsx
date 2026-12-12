"use client";

/** Detalle del pedido y hoja de preparación (pick-ticket) imprimible. */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { BarcodeEAN13 } from "@/components/BarcodeEAN13";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { ChatIcon, CheckIcon, ChevronLeftIcon, DownloadIcon, PrinterIcon, ScanIcon } from "@/components/Icons";
import { ORDER_STATUSES, whatsappUrl } from "@/lib/orders-admin";
import { taxLabel } from "@/lib/order-number";
import { PAYMENT_LABELS } from "@/lib/payments";
import { formatMoney } from "@/lib/pricing";
import { ORDER_STATUS_LABELS, type Order, type OrderStatus } from "@/types";
import { useAdmin } from "./AdminProvider";

function downloadCsv(order: Order) {
  // El apóstrofo evita que la hoja de cálculo interprete textos como fórmulas.
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [
    ["pedido", "sku", "ean13", "producto", "unidad", "cantidad"],
    ...order.lines.map((l) => [order.number, l.sku, l.ean13, l.name, l.unit, l.quantity]),
  ];
  const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `pick-ticket-${order.number}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { orders, settings, setOrderStatus } = useAdmin();
  const order = orders.find((o) => o.id === id);
  if (!order) return <p className="text-muted">El pedido no existe.</p>;
  return <Detail key={order.id} order={order} settings={settings} setOrderStatus={setOrderStatus} />;
}

function Detail({ order, settings, setOrderStatus }: {
  order: Order;
  settings: ReturnType<typeof useAdmin>["settings"];
  setOrderStatus: ReturnType<typeof useAdmin>["setOrderStatus"];
}) {
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const money = (amount: number) => formatMoney(amount, settings);
  const whatsapp = whatsappUrl(order, settings);

  /** Cada lectura suma una unidad preparada. */
  function scan(value: string) {
    setCode("");
    const line = order.lines.find((l) => l.ean13 === value.trim());
    if (!line) return setNotice({ ok: false, text: `${value} no está en este pedido.` });
    const count = picked[line.productId] ?? 0;
    if (count >= line.quantity) return setNotice({ ok: false, text: `${line.name} ya está completo.` });
    setPicked({ ...picked, [line.productId]: count + 1 });
    setNotice({ ok: true, text: `${line.name}: ${count + 1} de ${line.quantity}` });
  }

  async function change(status: OrderStatus) {
    setSaving(true);
    setNotice(null);
    try {
      await setOrderStatus(order, status);
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "No se pudo cambiar el estado." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="max-w-3xl space-y-4">
      <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 text-sm text-accent print:hidden">
        <ChevronLeftIcon size={16} />Pedidos
      </Link>
      <header>
        <p className="hidden text-sm print:block">
          {[settings.businessName, settings.address, settings.phone].filter(Boolean).join(" · ")}
        </p>
        <h1 className="text-2xl font-semibold tabular-nums">Pedido {order.number}</h1>
        <p className="text-sm">{order.customerName}{order.customerPhone && ` · ${order.customerPhone}`}</p>
        <p className="text-sm text-muted">
          {new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium", timeStyle: "short" }).format(order.createdAt)} · {order.deliveryAddress} · {PAYMENT_LABELS[order.paymentMethod]}
        </p>
        {order.notes && <p className="text-sm font-medium">Notas: {order.notes}</p>}
      </header>

      <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Estado del pedido">
        {ORDER_STATUSES.map((status) => (
          <button key={status} type="button" aria-pressed={order.status === status} disabled={saving}
            className="chip aria-pressed:bg-ink aria-pressed:text-white" onClick={() => void change(status)}>
            {ORDER_STATUS_LABELS[status]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" className="btn-primary" onClick={() => window.print()}><PrinterIcon size={18} />Imprimir pick-ticket</button>
        <button type="button" className="btn-secondary" onClick={() => downloadCsv(order)}><DownloadIcon size={18} />CSV</button>
        {whatsapp && <a className="btn-secondary" href={whatsapp} target="_blank" rel="noreferrer"><ChatIcon size={18} />WhatsApp</a>}
      </div>

      <section>
        <h2 className="text-lg font-semibold">Preparación</h2>
        <form className="mt-2 flex gap-2 print:hidden" onSubmit={(e) => { e.preventDefault(); if (code) scan(code); }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="Pistolea o escribe el EAN-13"
            aria-label="Verificar por EAN-13" className="field min-w-0 flex-1 tabular-nums" />
          <button type="button" className="btn-secondary" onClick={() => setScanning(true)}><ScanIcon size={18} />Cámara</button>
        </form>
        {notice && <p role="status" className={`mt-2 text-sm font-medium ${notice.ok ? "text-success" : "text-danger"}`}>{notice.text}</p>}
        <ul className="mt-2">
          {order.lines.map((line) => {
            const done = (picked[line.productId] ?? 0) >= line.quantity;
            return (
              <li key={line.productId} className="flex break-inside-avoid items-center gap-3 border-b border-hairline py-2">
                <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center rounded border ${done ? "border-success text-success" : "border-muted"}`}>
                  {done && <CheckIcon size={16} />}
                </span>
                <span className="w-10 shrink-0 text-center text-xl font-semibold tabular-nums">{line.quantity}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{line.name}</span>
                  <span className="block text-xs text-muted tabular-nums">{line.unit} · SKU {line.sku}</span>
                  <span className="block text-xs tabular-nums">EAN {line.ean13}</span>
                  {(picked[line.productId] ?? 0) > 0 && (
                    <span className="block text-xs font-semibold text-success print:hidden">Preparado {picked[line.productId]} de {line.quantity}</span>
                  )}
                </span>
                <BarcodeEAN13 code={line.ean13} label={line.name} height={38} className="w-32 shrink-0" />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-card bg-surface p-4 print:hidden">
        <h2 className="text-lg font-semibold">Desglose · Nivel {order.priceTier}</h2>
        <ul className="mt-2 space-y-1 text-sm tabular-nums">
          {order.lines.map((l) => (
            <li key={l.productId} className="flex justify-between gap-3">
              <span>{l.quantity} × {money(l.unitPrice)}{l.discountPercent > 0 && <> (lista {money(l.listUnitPrice)}, −{l.discountPercent}%)</>} · {l.name}</span>
              <span>{money(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-hairline pt-3 text-sm tabular-nums">
          {([["Precio de lista", order.totals.listSubtotal], ["Ahorro por nivel", -order.totals.savings], ["Envío", order.totals.shipping], ...(order.totals.tax !== undefined ? [[taxLabel(order.totals.taxIncluded), order.totals.tax] as const] : []), ["Total", order.totals.total]] as const).map(([label, value]) => (
            <div key={label} className={`flex justify-between ${label === "Total" ? "text-base font-semibold" : ""}`}>
              <dt>{label}</dt><dd>{money(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {scanning && <BarcodeScanner onClose={() => setScanning(false)} onDetect={(value) => { setScanning(false); scan(value); }} />}
    </article>
  );
}
