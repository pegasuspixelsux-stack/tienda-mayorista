export const PICKUP = "Retiro en local";
export const GUEST_ID = "guest";
/** Pedidos sin pagar simultáneos que admite un teléfono sin cuenta. */
export const MAX_GUEST_PENDING = 5;

/** El retiro en local no paga envío. */
export function deliveryTotals<T extends { shipping: number; total: number }>(totals: T, address: string): T {
  return address === PICKUP ? { ...totals, shipping: 0, total: totals.total - totals.shipping } : totals;
}

export const taxLabel = (included?: boolean) => (included ? "Impuesto (incluido)" : "Impuesto");

/** La primera orden es ORD-1001. */
export const orderNumber = (sequence: number) => `ORD-${1000 + sequence}`;

/** Acepta lo que escribe un cliente: minúsculas, espacios o solo el número. */
export function normalizeOrderNumber(text: string): string | null {
  const match = text.replace(/\s+/g, "").toUpperCase().match(/^(?:ORD-?)?(\d{4,9})$/);
  return match ? `ORD-${match[1]}` : null;
}
