/** "Base de datos" del modo demostración: cambios sobre los datos semilla. */
import { seedCategories, seedProducts, seedUsers } from "../data/catalog";
import type { Category, FrontOffer, Order, OrderStatus, Product, StoreSettings, UserProfile } from "../types";

export const DEMO_KEYS = {
  products: "demo-products-2",
  categories: "demo-category-list-2",
  users: "demo-users-2",
  pins: "demo-pins",
  orders: "demo-orders-2",
  orderStatus: "demo-order-status-2",
  settings: "demo-settings-2",
  offers: "demo-offers",
} as const;

// Referencias estables para useStored.
export const NO_PRODUCTS: Product[] | null = null;
export const NO_CATEGORIES: Category[] | null = null;
export const NO_USERS: UserProfile[] = [];
export const NO_SETTINGS: StoreSettings | null = null;
export const NO_OFFERS: FrontOffer[] = [];
export const NO_PINS: Record<string, string> = {};
export const NO_ORDERS: Order[] = [];
export const NO_STATUS: Record<string, { status: OrderStatus; updatedAt: number }> = {};

const byId = <T extends { id: string }>(base: readonly T[], changes: readonly T[]): T[] => {
  const map = new Map(base.map((item) => [item.id, item]));
  for (const item of changes) map.set(item.id, item);
  return [...map.values()];
};

export const demoProducts = (stored: Product[] | null) => stored ?? seedProducts;
export const demoCategories = (stored: Category[] | null) => stored ?? seedCategories;
export const demoUserList = (changes: UserProfile[], base: readonly UserProfile[] = seedUsers) =>
  byId(base, changes);
export const withStatus = (orders: Order[], changes: typeof NO_STATUS) =>
  orders.map((o) => (changes[o.id] ? { ...o, ...changes[o.id] } : o));
