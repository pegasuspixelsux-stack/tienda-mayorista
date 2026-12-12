/** Solicitud de cuenta mayorista (formulario público). */
import { normalizePhone } from "./phone";

export interface WholesaleRequestInput {
  businessName: string;
  contactName: string;
  phone: string;
  address: string;
  /** RUT o datos fiscales. */
  taxId?: string;
  /** Mensaje o volumen estimado de compra. */
  notes?: string;
}

export interface WholesaleRequest extends WholesaleRequestInput {
  status: "pending" | "approved" | "rejected";
  createdAt: number;
}

export const DEMO_REQUESTS_KEY = "demo-requests";
export const NO_REQUESTS: WholesaleRequest[] = [];

export function parseWholesaleRequest(body: unknown): WholesaleRequestInput | null {
  if (typeof body !== "object" || body === null) return null;
  const data = body as Record<string, unknown>;
  const text = (key: string, max = 200) => {
    const value = data[key] ?? "";
    return typeof value === "string" && value.length <= max ? value.trim() : null;
  };
  const businessName = text("businessName");
  const contactName = text("contactName");
  const address = text("address");
  const taxId = text("taxId", 40);
  const notes = text("notes", 500);
  const phone = normalizePhone(text("phone") ?? "");
  if (!businessName || !contactName || !address || !phone || taxId === null || notes === null) return null;
  return { businessName, contactName, phone, address, ...(taxId && { taxId }), ...(notes && { notes }) };
}
