/**
 * Motor de precios de 5 niveles.
 *
 * Funciones puras: las usan la tienda (para mostrar) y el backend (para validar).
 * El backend debe llamar a quoteOrder con datos leídos de Firestore y nunca
 * confiar en importes enviados por el cliente.
 *
 * Prioridad por nivel: producto > categoría > configuración global.
 */

import { PRICE_TIERS } from "../types";
import type {
  Category,
  Cents,
  OrderLine,
  OrderTotals,
  PriceTier,
  Product,
  StoreSettings,
  TierDiscounts,
  UserProfile,
} from "../types";

export const DEFAULT_TIER_DISCOUNTS: TierDiscounts = {
  1: 0,
  2: 5,
  3: 10,
  4: 15,
  5: 22,
};

export interface PricingContext {
  settings: Pick<StoreSettings, "tierDiscounts">;
  categories: readonly Category[];
}

export interface PriceResult {
  tier: PriceTier;
  listPrice: Cents;
  unitPrice: Cents;
  discountPercent: number;
  savingsPerUnit: Cents;
  source: "product" | "category" | "global";
}

type PricingCustomer = Pick<UserProfile, "status" | "priceTier">;

export function effectiveTier(customer: PricingCustomer | null | undefined): PriceTier {
  if (!customer || customer.status !== "active") return 1;
  return PRICE_TIERS.includes(customer.priceTier) ? customer.priceTier : 1;
}

/** Aplica un porcentaje trabajando en puntos básicos para evitar errores de coma flotante. */
export function discountedPrice(basePrice: Cents, percent: number): Cents {
  const basisPoints = Math.min(10_000, Math.max(0, Math.round(percent * 100)));
  return Math.round((basePrice * (10_000 - basisPoints)) / 10_000);
}

export function priceProduct(
  product: Product,
  tier: PriceTier,
  { settings, categories }: PricingContext,
): PriceResult {
  const override = product.tierOverrides?.[tier];
  const categoryPercent = categories.find((c) => c.id === product.categoryId)
    ?.tierDiscounts?.[tier];

  let unitPrice: Cents;
  let source: PriceResult["source"];

  if (override?.type === "price") {
    unitPrice = Math.min(product.basePrice, Math.max(0, Math.round(override.value)));
    source = "product";
  } else if (override) {
    unitPrice = discountedPrice(product.basePrice, override.value);
    source = "product";
  } else if (categoryPercent !== undefined) {
    unitPrice = discountedPrice(product.basePrice, categoryPercent);
    source = "category";
  } else {
    unitPrice = discountedPrice(product.basePrice, settings.tierDiscounts[tier]);
    source = "global";
  }

  const savingsPerUnit = product.basePrice - unitPrice;

  return {
    tier,
    listPrice: product.basePrice,
    unitPrice,
    discountPercent:
      product.basePrice > 0 ? Math.round((savingsPerUnit / product.basePrice) * 1000) / 10 : 0,
    savingsPerUnit,
    source,
  };
}

/** Precio de un producto para el nivel de un cliente. Lo usa toda la tienda. */
export function calculateTierPrice(
  product: Product,
  userTier: PriceTier,
  context: PricingContext,
): PriceResult {
  return priceProduct(product, userTier, context);
}

export function priceAllTiers(product: Product, context: PricingContext): PriceResult[] {
  return PRICE_TIERS.map((tier) => priceProduct(product, tier, context));
}

// ---------------------------------------------------------------------------
// Cotización de carrito / pedido
// ---------------------------------------------------------------------------

export interface CartItem {
  productId: string;
  quantity: number;
}

export type QuoteIssue =
  | { code: "empty_cart" }
  | { code: "account_suspended" }
  | { code: "unavailable"; productId: string }
  | { code: "invalid_quantity"; productId: string }
  | { code: "insufficient_stock"; productId: string; available: number }
  | { code: "below_wholesale_minimum"; minimum: Cents; subtotal: Cents };

export interface Quote {
  tier: PriceTier;
  lines: OrderLine[];
  totals: OrderTotals;
  /** Si no está vacío, el pedido no se puede confirmar. */
  issues: QuoteIssue[];
}

export interface QuoteInput extends PricingContext {
  items: readonly CartItem[];
  products: readonly Product[];
  customer: (PricingCustomer & Pick<UserProfile, "role">) | null;
  settings: Pick<StoreSettings, "tierDiscounts" | "shippingFee" | "wholesaleMinimumOrder" | "taxPercent" | "taxIncluded">;
}

export function quoteOrder(input: QuoteInput): Quote {
  const { items, products, customer, settings } = input;
  const tier = effectiveTier(customer);
  const issues: QuoteIssue[] = [];

  if (customer?.status === "suspended") issues.push({ code: "account_suspended" });

  // Se agrupan las líneas repetidas para que el stock se valide sobre el total.
  const quantities = new Map<string, number>();
  for (const { productId, quantity } of items) {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      issues.push({ code: "invalid_quantity", productId });
      continue;
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  const lines: OrderLine[] = [];
  for (const [productId, quantity] of quantities) {
    const product = products.find((p) => p.id === productId);
    const hidden = input.categories.some((c) => c.id === product?.categoryId && !c.active);
    if (!product || !product.active || hidden) {
      issues.push({ code: "unavailable", productId });
      continue;
    }
    if (quantity > product.stock) {
      issues.push({ code: "insufficient_stock", productId, available: product.stock });
    }
    const price = priceProduct(product, tier, input);
    lines.push({
      productId,
      sku: product.sku,
      ean13: product.ean13,
      name: product.name,
      categoryId: product.categoryId,
      unit: product.unit,
      quantity,
      listUnitPrice: price.listPrice,
      unitPrice: price.unitPrice,
      discountPercent: price.discountPercent,
      lineTotal: price.unitPrice * quantity,
    });
  }

  if (items.length === 0) issues.push({ code: "empty_cart" });

  const listSubtotal = lines.reduce((sum, l) => sum + l.listUnitPrice * l.quantity, 0);
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = lines.length > 0 ? settings.shippingFee : 0;

  const rate = settings.taxPercent ?? 0;
  const included = settings.taxIncluded ?? false;
  const tax = Math.round((subtotal * rate) / (included ? 100 + rate : 100));

  if (
    customer?.role === "wholesale" &&
    lines.length > 0 &&
    subtotal < settings.wholesaleMinimumOrder
  ) {
    issues.push({
      code: "below_wholesale_minimum",
      minimum: settings.wholesaleMinimumOrder,
      subtotal,
    });
  }

  return {
    tier,
    lines,
    totals: {
      listSubtotal,
      savings: listSubtotal - subtotal,
      subtotal,
      shipping,
      total: subtotal + shipping + (included ? 0 : tax),
      ...(rate > 0 && { tax, taxIncluded: included }),
    },
    issues,
  };
}

export function formatMoney(
  amount: Cents,
  { currency, locale }: Pick<StoreSettings, "currency" | "locale">,
): string {
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amount / 10 ** digits);
}
