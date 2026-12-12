/** Validación del formulario de ajustes. */
import { PRICE_TIERS } from "../types";
import type { PaymentMethod, PriceTier, StoreSettings, TierDiscounts } from "../types";
import { parseMoney } from "./csv";

/** Los importes se guardan en centésimas: solo monedas con dos decimales. */
export const CURRENCIES = [
  { code: "USD", locale: "es-US", label: "Dólar estadounidense" },
  { code: "MXN", locale: "es-MX", label: "Peso mexicano" },
  { code: "COP", locale: "es-CO", label: "Peso colombiano" },
  { code: "ARS", locale: "es-AR", label: "Peso argentino" },
  { code: "PEN", locale: "es-PE", label: "Sol peruano" },
  { code: "GTQ", locale: "es-GT", label: "Quetzal" },
  { code: "DOP", locale: "es-DO", label: "Peso dominicano" },
  { code: "BOB", locale: "es-BO", label: "Boliviano" },
  { code: "EUR", locale: "es-ES", label: "Euro" },
];

export interface SettingsForm {
  businessName: string;
  siteTitle: string;
  iconUrl: string;
  logoUrl: string;
  headerStyle: "name" | "logo";
  phone: string;
  address: string;
  currency: string;
  shippingFee: string;
  taxPercent: string;
  taxIncluded: boolean;
  wholesaleMinimumOrder: string;
  tierDiscounts: Record<PriceTier, string>;
  paymentMethods: Record<PaymentMethod, boolean>;
  whatsappTemplate: string;
  deliveryHours: string;
  purchaseTerms: string;
  alertsPhone: string;
  maintenance: boolean;
}

export function toSettingsForm(s: StoreSettings): SettingsForm {
  return {
    businessName: s.businessName,
    siteTitle: s.siteTitle ?? "",
    iconUrl: s.iconUrl ?? "",
    logoUrl: s.logoUrl ?? "",
    headerStyle: s.headerStyle ?? "name",
    phone: s.phone,
    address: s.address,
    currency: s.currency,
    shippingFee: (s.shippingFee / 100).toFixed(2),
    taxPercent: String(s.taxPercent ?? 0),
    taxIncluded: s.taxIncluded ?? false,
    wholesaleMinimumOrder: (s.wholesaleMinimumOrder / 100).toFixed(2),
    tierDiscounts: Object.fromEntries(
      PRICE_TIERS.map((t) => [t, String(s.tierDiscounts[t])]),
    ) as Record<PriceTier, string>,
    paymentMethods: { ...s.paymentMethods, card_on_delivery: s.paymentMethods.card_on_delivery ?? false },
    whatsappTemplate: s.whatsappTemplate,
    deliveryHours: s.deliveryHours ?? "",
    purchaseTerms: s.purchaseTerms ?? "",
    alertsPhone: s.alertsPhone ?? "",
    maintenance: s.maintenance ?? false,
  };
}

export function parsePercent(text: string): number | null {
  const value = text.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) return null;
  return Number(value);
}

export function parseSettings(form: SettingsForm): { settings: StoreSettings } | { error: string } {
  const businessName = form.businessName.trim();
  const whatsappTemplate = form.whatsappTemplate.trim();
  const currency = CURRENCIES.find((c) => c.code === form.currency);
  const shippingFee = parseMoney(form.shippingFee);
  const wholesaleMinimumOrder = parseMoney(form.wholesaleMinimumOrder);

  const alertsPhone = form.alertsPhone.replace(/[\s()-]/g, "");
  if (alertsPhone && !/^\+?\d{8,15}$/.test(alertsPhone)) {
    return { error: "El número de WhatsApp de alertas no es válido." };
  }
  if (!businessName) return { error: "Escribe el nombre del comercio." };
  if (!currency) return { error: "Elige una moneda de la lista." };
  if (shippingFee === null) return { error: "Costo de envío no válido." };
  if (wholesaleMinimumOrder === null) return { error: "Pedido mínimo mayorista no válido." };

  const taxPercent = parsePercent(form.taxPercent || "0");
  if (taxPercent === null) return { error: "El impuesto debe estar entre 0 y 100." };

  if (form.headerStyle === "logo" && !form.logoUrl) return { error: "Sube un logo o elige icono y título." };
  const image = /^(https:\/\/|data:image\/)/;

  const tierDiscounts = {} as TierDiscounts;
  for (const tier of PRICE_TIERS) {
    // El nivel 1 es el precio base.
    const percent = tier === 1 ? 0 : parsePercent(form.tierDiscounts[tier]);
    if (percent === null) return { error: `El descuento del nivel ${tier} debe estar entre 0 y 100.` };
    tierDiscounts[tier] = percent;
  }
  if (!Object.values(form.paymentMethods).some(Boolean)) {
    return { error: "Activa al menos un método de pago." };
  }
  if (!whatsappTemplate || whatsappTemplate.length > 500) {
    return { error: "El mensaje de WhatsApp debe tener entre 1 y 500 caracteres." };
  }

  return {
    settings: {
      businessName,
      ...(form.siteTitle.trim() && { siteTitle: form.siteTitle.trim().slice(0, 70) }),
      ...(image.test(form.iconUrl) && { iconUrl: form.iconUrl }),
      ...(image.test(form.logoUrl) && { logoUrl: form.logoUrl }),
      ...(form.headerStyle === "logo" && { headerStyle: form.headerStyle }),
      phone: form.phone.trim(),
      address: form.address.trim(),
      currency: currency.code,
      locale: currency.locale,
      shippingFee,
      ...(taxPercent > 0 && { taxPercent, taxIncluded: form.taxIncluded }),
      wholesaleMinimumOrder,
      tierDiscounts,
      paymentMethods: { ...form.paymentMethods },
      whatsappTemplate,
      ...(form.deliveryHours.trim() && { deliveryHours: form.deliveryHours.trim().slice(0, 500) }),
      ...(form.purchaseTerms.trim() && { purchaseTerms: form.purchaseTerms.trim().slice(0, 2000) }),
      ...(alertsPhone && { alertsPhone }),
      ...(form.maintenance && { maintenance: true }),
    },
  };
}
