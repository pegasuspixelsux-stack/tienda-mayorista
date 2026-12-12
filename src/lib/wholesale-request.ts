/** Solicitud de cuenta mayorista (formulario público). */
import { normalizePhone } from "./phone";

export interface WholesaleRequestInput {
  businessName: string;
  contactName: string;
  phone: string;
  address: string;
  activity: string;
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
  const text = (key: string) => {
    const value = data[key];
    return typeof value === "string" && value.trim() && value.length <= 200 ? value.trim() : null;
  };
  const businessName = text("businessName");
  const contactName = text("contactName");
  const address = text("address");
  const activity = text("activity");
  const phone = normalizePhone(text("phone") ?? "");
  if (!businessName || !contactName || !address || !activity || !phone) return null;
  return { businessName, contactName, phone, address, activity };
}
