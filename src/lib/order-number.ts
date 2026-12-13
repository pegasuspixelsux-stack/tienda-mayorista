export const PICKUP = "Retiro en local";
export const GUEST_ID = "guest";
/** Pedidos sin pagar simultáneos que admite un teléfono sin cuenta. */
export const MAX_GUEST_PENDING = 5;

/** El retiro en local no paga envío. */
export function deliveryTotals<T extends { shipping: number; total: number }>(totals: T, address: string): T {
  return address === PICKUP ? { ...totals, shipping: 0, total: totals.total - totals.shipping } : totals;
}

/** Fila de impuesto de un resumen; con RUT, lo descontado o el cero. */
export function taxRow({ tax, taxIncluded, taxExempt }: { tax?: number; taxIncluded?: boolean; taxExempt?: number }): [string, number] | null {
  if (tax === undefined) return null;
  if (taxExempt !== undefined) {
    return taxIncluded ? ["Impuesto descontado (RUT)", -taxExempt] : ["Impuesto (exento por RUT)", 0];
  }
  return [taxIncluded ? "Impuesto (incluido)" : "Impuesto", tax];
}

/** La primera orden es ORD-1001. */
export const orderNumber = (sequence: number) => `ORD-${1000 + sequence}`;

/** Acepta lo que escribe un cliente: minúsculas, espacios o solo el número. */
export function normalizeOrderNumber(text: string): string | null {
  const match = text.replace(/\s+/g, "").toUpperCase().match(/^(?:ORD-?)?(\d{4,9})$/);
  return match ? `ORD-${match[1]}` : null;
}
