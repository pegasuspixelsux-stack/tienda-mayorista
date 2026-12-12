"use client";

/** Horarios, condiciones y contacto, con lo que el comercio carga en Ajustes. */
import { formatMoney } from "@/lib/pricing";
import type { PaymentMethod } from "@/types";
import { useStore } from "./StoreProvider";

const METHODS: Record<PaymentMethod, string> = {
  transfer: "transferencia",
  cash_on_delivery: "pago contra entrega",
  card_on_delivery: "tarjeta en la entrega",
  external_gateway: "pasarela externa",
};

export function HelpView() {
  const { settings } = useStore();
  const phone = settings.phone.replace(/\D/g, "");
  const methods = (Object.keys(METHODS) as PaymentMethod[]).filter((m) => settings.paymentMethods[m]).map((m) => METHODS[m]);
  const section = "scroll-mt-28 rounded-card border border-hairline p-4";

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Atención y pedidos</h1>
      <section id="horarios" className={section}>
        <h2 className="text-lg font-semibold">Horarios de entrega</h2>
        <p className="mt-1 text-sm whitespace-pre-line">{settings.deliveryHours || "Consulta el horario por WhatsApp."}</p>
      </section>
      <section id="condiciones" className={section}>
        <h2 className="text-lg font-semibold">Condiciones de compra</h2>
        <ul className="mt-1 list-disc pl-5 text-sm">
          <li>Envío: {settings.shippingFee > 0 ? formatMoney(settings.shippingFee, settings) : "gratis"}.</li>
          {Boolean(settings.taxPercent) && (
            <li>Impuesto: {settings.taxPercent}% {settings.taxIncluded ? "incluido en los precios" : "sobre los productos"}.</li>
          )}
          <li>Pedido mínimo mayorista: {formatMoney(settings.wholesaleMinimumOrder, settings)}.</li>
          <li>Medios de pago: {methods.join(", ")}.</li>
        </ul>
        {settings.purchaseTerms && <p className="mt-2 text-sm whitespace-pre-line">{settings.purchaseTerms}</p>}
      </section>
      <section id="contacto" className={section}>
        <h2 className="text-lg font-semibold">Contacto</h2>
        <p className="mt-1 text-sm">{settings.address}</p>
        {phone && <a className="btn-primary mt-3" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
      </section>
    </div>
  );
}
