/** Validación del alta y edición de clientes (navegador y servidor). */
import { PRICE_TIERS } from "../types";
import type { AccountStatus, Cents, CustomerType, PaymentTerms, PriceTier } from "../types";
import { PIN_PATTERN } from "./pin-policy";

export interface CustomerInput {
  /** Ausente en un alta. */
  id?: string;
  displayName: string;
  businessName: string;
  phone: string;
  email: string;
  address: string;
  role: CustomerType;
  priceTier: PriceTier;
  paymentTerms: PaymentTerms;
  creditLimit: Cents;
  status: AccountStatus;
  /** Solo si se crea o cambia. */
  pin?: string;
}

export const PAYMENT_TERMS_LABELS: Record<PaymentTerms, string> = {
  prepaid: "Pago anticipado",
  net_7: "Crédito 7 días",
  net_15: "Crédito 15 días",
  net_30: "Crédito 30 días",
};

export function parseCustomer(body: unknown): CustomerInput | null {
  if (typeof body !== "object" || body === null) return null;
  const data = body as Record<string, unknown>;
  const text = (key: string) => {
    const value = data[key];
    return typeof value === "string" && value.length <= 300 ? value.trim() : null;
  };

  const id = data.id === undefined ? undefined : String(data.id);
  const displayName = text("displayName");
  const businessName = text("businessName");
  const phone = text("phone");
  const email = text("email")?.toLowerCase();
  const address = text("address");
  const pin = data.pin === undefined || data.pin === "" ? undefined : String(data.pin);
  const role = data.role as CustomerType;
  const priceTier = data.priceTier as PriceTier;
  const paymentTerms = data.paymentTerms as PaymentTerms;
  const status = data.status as AccountStatus;
  const creditLimit = data.creditLimit as number;

  if (id !== undefined && !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  if (!displayName || businessName === null || address === null) return null;
  if (phone === null || email === undefined) return null;
  if (role !== "retail" && role !== "wholesale") return null;
  if (!PRICE_TIERS.includes(priceTier)) return null;
  if (!(paymentTerms in PAYMENT_TERMS_LABELS)) return null;
  if (status !== "active" && status !== "suspended") return null;
  if (!Number.isInteger(creditLimit) || creditLimit < 0) return null;
  if (phone && !/^\+\d{8,15}$/.test(phone)) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (pin !== undefined && !PIN_PATTERN.test(pin)) return null;
  // El acceso mayorista es teléfono + PIN.
  if (role === "wholesale" && (!phone || (!id && !pin))) return null;

  return {
    ...(id !== undefined && { id }),
    displayName,
    businessName,
    phone,
    email,
    address,
    role,
    priceTier,
    paymentTerms,
    creditLimit,
    status,
    ...(pin !== undefined && { pin }),
  };
}
