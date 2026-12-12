/** Validación del formulario de configuración. Los niveles se editan aparte. */
import type { StoreSettings } from "../types";
import { parseMoney } from "./csv";

/** Los importes se guardan en centésimas: solo monedas con dos decimales. */
export const CURRENCIES = [
  { code: "USD", locale: "es-US", label: "Dólar estadounidense" },
  { code: "UYU", locale: "es-UY", label: "Peso uruguayo" },
  { code: "ARS", locale: "es-AR", label: "Peso argentino" },
  { code: "MXN", locale: "es-MX", label: "Peso mexicano" },
  { code: "COP", locale: "es-CO", label: "Peso colombiano" },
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
  bankDetails: string;
  mercadoPago: string;
  maintenance: boolean;
}

export function toSettingsForm(s: EditableSettings): SettingsForm {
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
    bankDetails: s.bankDetails ?? "",
    mercadoPago: s.mercadoPago ?? "",
    maintenance: s.maintenance ?? false,
  };
}

export function parsePercent(text: string): number | null {
  const value = text.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) return null;
  return Number(value);
}

export type EditableSettings = Omit<StoreSettings, "tierDiscounts" | "tierNames">;

export function parseSettings(form: SettingsForm): { settings: EditableSettings } | { error: string } {
  const businessName = form.businessName.trim();
  const currency = CURRENCIES.find((c) => c.code === form.currency);
  const shippingFee = parseMoney(form.shippingFee);
  const wholesaleMinimumOrder = parseMoney(form.wholesaleMinimumOrder);
  const phone = form.phone.replace(/[\s()-]/g, "");

  if (!businessName) return { error: "Escribe el nombre del comercio." };
  if (phone && !/^\+\d{8,15}$/.test(phone)) {
    return { error: "El WhatsApp del negocio va con código de país, p. ej. +598 99 123 456." };
  }
  if (!currency) return { error: "Elige una moneda de la lista." };
  if (shippingFee === null) return { error: "Costo de envío no válido." };
  if (wholesaleMinimumOrder === null) return { error: "Pedido mínimo mayorista no válido." };
  const taxPercent = parsePercent(form.taxPercent || "0");
  if (taxPercent === null) return { error: "El impuesto debe estar entre 0 y 100." };
  if (form.headerStyle === "logo" && !form.logoUrl) return { error: "Sube un logo o elige icono y título." };
  const image = /^(https:\/\/|data:image\/)/;

  return {
    settings: {
      businessName,
      ...(form.siteTitle.trim() && { siteTitle: form.siteTitle.trim().slice(0, 70) }),
      ...(image.test(form.iconUrl) && { iconUrl: form.iconUrl }),
      ...(image.test(form.logoUrl) && { logoUrl: form.logoUrl }),
      ...(form.headerStyle === "logo" && { headerStyle: form.headerStyle }),
      phone,
      address: form.address.trim(),
      currency: currency.code,
      locale: currency.locale,
      shippingFee,
      ...(taxPercent > 0 && { taxPercent, taxIncluded: form.taxIncluded }),
      wholesaleMinimumOrder,
      ...(form.bankDetails.trim() && { bankDetails: form.bankDetails.trim().slice(0, 500) }),
      ...(form.mercadoPago.trim() && { mercadoPago: form.mercadoPago.trim().slice(0, 200) }),
      ...(form.maintenance && { maintenance: true }),
    },
  };
}
