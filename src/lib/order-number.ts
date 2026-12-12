export const PICKUP = "Retiro en local";
export const GUEST_ID = "guest";
/** Pedidos pendientes simultáneos que admite un teléfono sin cuenta. */
export const MAX_GUEST_PENDING = 5;

/** El retiro en local no paga envío. */
export function deliveryTotals<T extends { shipping: number; total: number }>(totals: T, address: string): T {
  return address === PICKUP ? { ...totals, shipping: 0, total: totals.total - totals.shipping } : totals;
}

export const taxLabel = (included?: boolean) => (included ? "Impuesto (incluido)" : "Impuesto");

export const orderNumber = (year: number, sequence: number) =>
  `ORD-${year}-${String(sequence).padStart(4, "0")}`;

/** Acepta lo que escribe un cliente: minúsculas y espacios. */
export function normalizeOrderNumber(text: string): string | null {
  const number = text.replace(/\s+/g, "").toUpperCase();
  return /^(ORD-\d{4}-\d{4,}|[PD]-\d+)$/.test(number) ? number : null;
}
