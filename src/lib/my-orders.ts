/** Últimos pedidos hechos desde este dispositivo (sin cuenta). */
import type { Order } from "../types";

export const MY_ORDERS_KEY = "my-orders";

export type SavedOrder = Pick<Order, "number" | "createdAt" | "lines" | "totals">;

export const NO_SAVED_ORDERS: SavedOrder[] = [];

export const rememberOrder = (list: readonly SavedOrder[], { number, createdAt, lines, totals }: Order) =>
  [{ number, createdAt, lines, totals }, ...list.filter((o) => o.number !== number)].slice(0, 10);
