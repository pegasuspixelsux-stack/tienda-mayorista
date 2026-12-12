import type { CartItem } from "./pricing";

export const MAX_LINE_QUANTITY = 10_000;

/** Fija la cantidad de un producto; 0 lo elimina. Nunca supera el stock. */
export function setCartQuantity(
  cart: readonly CartItem[],
  productId: string,
  quantity: number,
  stock: number,
): CartItem[] {
  const next = Math.min(Math.max(0, Math.trunc(quantity) || 0), stock, MAX_LINE_QUANTITY);
  if (next <= 0) return cart.filter((item) => item.productId !== productId);
  if (!cart.some((item) => item.productId === productId)) {
    return [...cart, { productId, quantity: next }];
  }
  return cart.map((item) => (item.productId === productId ? { productId, quantity: next } : item));
}
