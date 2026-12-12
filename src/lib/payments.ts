import type { PaymentMethod } from "../types";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash_on_delivery: "Efectivo contra entrega",
  transfer: "Transferencia bancaria",
  card_on_delivery: "Tarjeta / POS en la entrega",
  external_gateway: "Pago en línea",
};

export const PAYMENT_METHODS = Object.keys(PAYMENT_LABELS) as PaymentMethod[];
