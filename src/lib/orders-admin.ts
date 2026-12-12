import { ORDER_STATUS_LABELS, PAYMENT_LABELS } from "../types";
import type { CustomerType, Order, OrderStatus, StoreSettings } from "../types";
import { PICKUP } from "./order-number";
import { formatMoney } from "./pricing";

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

/** Nada sale a reparto sin el pago confirmado. */
export const canMoveTo = (from: OrderStatus, to: OrderStatus) =>
  to !== "delivering" || from === "paid" || from === "delivering";

export interface OrderFilters {
  status?: OrderStatus | "";
  /** Número de pedido o nombre del cliente. */
  search?: string;
  customerType?: CustomerType | "";
}

export function filterOrders(orders: readonly Order[], filters: OrderFilters): Order[] {
  const search = filters.search?.trim().toLowerCase();
  return orders.filter(
    (o) =>
      (!search || `${o.number} ${o.customerName}`.toLowerCase().includes(search)) &&
      (!filters.status || o.status === filters.status) &&
      (!filters.customerType || o.customerType === filters.customerType),
  );
}

function paymentText(order: Order, settings: StoreSettings, total: string): string {
  switch (order.paymentMethod) {
    case "transfer":
      return settings.bankDetails
        ? `Datos para la transferencia:\n${settings.bankDetails}\nEnvíanos el comprobante por este medio.`
        : "Te pasamos los datos para la transferencia por este medio.";
    case "mercado_pago":
      return settings.mercadoPago
        ? `Paga con Mercado Pago: ${settings.mercadoPago}\nEnvíanos el comprobante por este medio.`
        : "Te enviamos el link de Mercado Pago por este medio.";
    case "cash":
      return `Confírmanos que pagarás ${total} en efectivo.`;
    case "check":
      return `Confírmanos que pagarás ${total} con cheque.`;
  }
}

/** Mensaje al cliente según el estado del pedido. */
export function orderMessage(order: Order, settings: StoreSettings): string {
  const total = formatMoney(order.totals.total, settings);
  const header = `Hola ${order.customerName}, te escribimos de ${settings.businessName} por tu pedido ${order.number}, total ${total}.`;
  const pickup = order.deliveryAddress === PICKUP;
  const body = {
    pending_payment: `${paymentText(order, settings, total)}\nDespachamos cuando el pago esté confirmado.`,
    paid: `Tu pago (${PAYMENT_LABELS[order.paymentMethod]}) está confirmado. ${pickup ? "Ya puedes retirarlo en el local." : "Lo enviamos a tu dirección."}`,
    delivering: pickup ? "Tu pedido figura como entregado." : "Tu pedido está en reparto.",
    cancelled: "El pedido fue cancelado.",
  }[order.status];
  return `${header}\n${body}`;
}

export function whatsappUrl(order: Order, settings: StoreSettings): string | null {
  const phone = order.customerPhone?.replace(/\D/g, "");
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(orderMessage(order, settings))}` : null;
}
