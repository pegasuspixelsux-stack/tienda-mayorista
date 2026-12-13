/** Validación del alta y edición de mayoristas (navegador y servidor). */
import { PRICE_TIERS } from "../types";
import type { AccountStatus, PriceTier } from "../types";
import { PIN_PATTERN } from "./pin-policy";

export interface CustomerInput {
  /** Ausente en un alta. */
  id?: string;
  displayName: string;
  businessName: string;
  phone: string;
  address: string;
  /** RUT, opcional. */
  taxId?: string;
  priceTier: PriceTier;
  status: AccountStatus;
  /** Solo si se crea o cambia. */
  pin?: string;
}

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
  const address = text("address");
  const pin = data.pin === undefined || data.pin === "" ? undefined : String(data.pin);
  const taxId = typeof data.taxId === "string" ? data.taxId.trim() : "";
  const priceTier = data.priceTier as PriceTier;
  const status = data.status as AccountStatus;

  if (id !== undefined && !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
  if (!displayName || businessName === null || address === null || taxId.length > 40) return null;
  if (!PRICE_TIERS.includes(priceTier)) return null;
  if (status !== "active" && status !== "suspended") return null;
  // El acceso mayorista es teléfono + PIN.
  if (!phone || !/^\+\d{8,15}$/.test(phone) || (!id && !pin)) return null;
  if (pin !== undefined && !PIN_PATTERN.test(pin)) return null;

  return {
    ...(id !== undefined && { id }),
    displayName,
    businessName,
    phone,
    address,
    ...(taxId && { taxId }),
    priceTier,
    status,
    ...(pin !== undefined && { pin }),
  };
}
