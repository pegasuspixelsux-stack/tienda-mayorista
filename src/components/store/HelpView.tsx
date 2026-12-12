"use client";

/** Condiciones y contacto, con lo que el comercio carga en Configuración. */
import { formatMoney } from "@/lib/pricing";
import { PAYMENT_LABELS } from "@/types";
import { useStore } from "./StoreProvider";

export function HelpView() {
  const { settings } = useStore();
  const phone = settings.phone.replace(/\D/g, "");
  const section = "scroll-mt-28 rounded-card border border-hairline p-4";

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Atención y pedidos</h1>
      <section id="condiciones" className={section}>
        <h2 className="text-lg font-semibold">Condiciones de compra</h2>
        <ul className="mt-1 list-disc pl-5 text-sm">
          <li>Envío: {settings.shippingFee > 0 ? formatMoney(settings.shippingFee, settings) : "gratis"}.</li>
          {Boolean(settings.taxPercent) && (
            <li>Impuesto: {settings.taxPercent}% {settings.taxIncluded ? "incluido en los precios" : "sobre los productos"}.</li>
          )}
          <li>Pedido mínimo mayorista: {formatMoney(settings.wholesaleMinimumOrder, settings)}.</li>
          <li>Medios de pago: {Object.values(PAYMENT_LABELS).join(", ")}.</li>
          <li>Ningún pedido sale a reparto sin el pago confirmado.</li>
        </ul>
      </section>
      <section id="contacto" className={section}>
        <h2 className="text-lg font-semibold">Contacto</h2>
        <p className="mt-1 text-sm">{settings.address}</p>
        {phone && <a className="btn-primary mt-3" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
      </section>
    </div>
  );
}
