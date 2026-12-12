/** "Base de datos" del modo demostración: cambios sobre los datos semilla. */
import { seedCategories, seedProductCosts, seedProducts, seedUsers } from "../data/catalog";
import type { Category, Order, OrderStatus, Product, StoreSettings, UserProfile } from "../types";

export const DEMO_KEYS = {
  products: "demo-products",
  costs: "demo-costs",
  categories: "demo-category-list",
  views: "demo-views",
  users: "demo-users",
  pins: "demo-pins",
  orders: "demo-orders",
  orderStatus: "demo-order-status",
  settings: "demo-settings",
} as const;

// Referencias estables para useStored.
export const NO_PRODUCTS: Product[] | null = null;
export const NO_COSTS: Record<string, number> = {};
export const NO_CATEGORIES: Category[] | null = null;
export const NO_VIEWS: Record<string, number> = {};
export const NO_USERS: UserProfile[] = [];
export const NO_SETTINGS: StoreSettings | null = null;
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

// Visitas de ejemplo deterministas; dos productos muy vistos y sin ventas.
const SEED_VIEWS = Object.fromEntries(
  seedProducts.map((p, i) => [p.id, p.id === "lim-004" || p.id === "sna-004" ? 160 : 20 + ((i * 37) % 90)]),
);
export const demoViews = (id: string, added: Record<string, number>) =>
  (SEED_VIEWS[id] ?? 0) + (added[id] ?? 0);
export const demoUserList = (changes: UserProfile[], base: readonly UserProfile[] = seedUsers) =>
  byId(base, changes);
export const demoCosts = (changes: Record<string, number>): Record<string, number> => ({
  ...Object.fromEntries(seedProductCosts.map((c) => [c.productId, c.cost])),
  ...changes,
});
export const withStatus = (orders: Order[], changes: typeof NO_STATUS) =>
  orders.map((o) => (changes[o.id] ? { ...o, ...changes[o.id] } : o));
