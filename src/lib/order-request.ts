/** Validación del cuerpo de POST /api/orders. No se fía de nada del cliente. */
import type { Cents, PaymentMethod } from "../types";
import { MAX_LINE_QUANTITY } from "./cart";
import type { CartItem } from "./pricing";

export interface OrderRequest {
  /** Identificador por intento: reenviar la misma petición no duplica el pedido. */
  requestId: string;
  items: CartItem[];
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  notes: string;
  /** Total que vio el cliente; si el real difiere, se le pide revisar. */
  expectedTotal: Cents;
}

const PAYMENT_METHODS: PaymentMethod[] = ["transfer", "cash_on_delivery", "external_gateway"];
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_LINES = 100;

export function parseOrderRequest(body: unknown): OrderRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const { requestId, items, paymentMethod, deliveryAddress, notes, expectedTotal } =
    body as Record<string, unknown>;

  if (typeof requestId !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(requestId)) return null;
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINES) return null;
  if (!PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)) return null;
  if (typeof deliveryAddress !== "string" || typeof notes !== "string") return null;
  if (!Number.isInteger(expectedTotal)) return null;

  const address = deliveryAddress.trim();
  if (!address || address.length > 300 || notes.length > 500) return null;

  const parsed: CartItem[] = [];
  for (const item of items) {
    const { productId, quantity } = (item ?? {}) as Record<string, unknown>;
    if (typeof productId !== "string" || !ID.test(productId)) return null;
    if (!Number.isInteger(quantity)) return null;
    if ((quantity as number) < 1 || (quantity as number) > MAX_LINE_QUANTITY) return null;
    parsed.push({ productId, quantity: quantity as number });
  }

  return {
    requestId,
    items: parsed,
    paymentMethod: paymentMethod as PaymentMethod,
    deliveryAddress: address,
    notes: notes.trim(),
    expectedTotal: expectedTotal as number,
  };
}
