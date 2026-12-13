/**
 * Motor de precios de 5 niveles.
 *
 * Funciones puras: las usan la tienda (para mostrar) y el backend (para validar).
 * El backend debe llamar a quoteOrder con datos leídos de Firestore y nunca
 * confiar en importes enviados por el cliente.
 */

import { PRICE_TIERS } from "../types";
import type {
  Category,
  Cents,
  FrontOffer,
  OrderLine,
  OrderTotals,
  PriceTier,
  Product,
  StoreSettings,
  TierDiscounts,
  UserProfile,
} from "../types";
import { promoPrices } from "./offers";

export const DEFAULT_TIER_DISCOUNTS: TierDiscounts = { 1: 0, 2: 5, 3: 10, 4: 15, 5: 22 };

export interface PriceResult {
  tier: PriceTier;
  listPrice: Cents;
  unitPrice: Cents;
  discountPercent: number;
  savingsPerUnit: Cents;
  /** El precio sale de una oferta de portada y no del nivel. */
  promo: boolean;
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
  product: Pick<Product, "id" | "basePrice">,
  tier: PriceTier,
  settings: Pick<StoreSettings, "tierDiscounts"> & { offers?: readonly FrontOffer[] },
): PriceResult {
  const tierPrice = discountedPrice(product.basePrice, settings.tierDiscounts[tier]);
  // La oferta no se suma al nivel: se cobra el menor de los dos.
  const offered = settings.offers && promoPrices(settings.offers)[product.id];
  const promo = offered !== undefined && offered < tierPrice;
  const unitPrice = promo ? offered : tierPrice;
  const savingsPerUnit = product.basePrice - unitPrice;
  return {
    tier,
    listPrice: product.basePrice,
    unitPrice,
    discountPercent:
      product.basePrice > 0 ? Math.round((savingsPerUnit / product.basePrice) * 1000) / 10 : 0,
    savingsPerUnit,
    promo,
  };
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type QuoteIssue =
  | { code: "empty_cart" }
  | { code: "account_suspended" }
  | { code: "unavailable"; productId: string }
  | { code: "invalid_quantity"; productId: string }
  | { code: "below_wholesale_minimum"; minimum: Cents; subtotal: Cents };

export interface Quote {
  tier: PriceTier;
  lines: OrderLine[];
  totals: OrderTotals;
  /** Si no está vacío, el pedido no se puede confirmar. */
  issues: QuoteIssue[];
}

export interface QuoteInput {
  items: readonly CartItem[];
  products: readonly Product[];
  categories: readonly Category[];
  customer: (PricingCustomer & Pick<UserProfile, "role" | "taxId">) | null;
  /** El cliente pide no pagar impuesto; solo vale para un mayorista con RUT. */
  taxExempt?: boolean;
  settings: Pick<StoreSettings, "tierDiscounts" | "shippingFee" | "wholesaleMinimumOrder" | "taxPercent" | "taxIncluded"> & {
    offers?: readonly FrontOffer[];
  };
}

export function quoteOrder({ items, products, categories, customer, settings, taxExempt }: QuoteInput): Quote {
  const tier = effectiveTier(customer);
  const issues: QuoteIssue[] = [];

  if (customer?.status === "suspended") issues.push({ code: "account_suspended" });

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
    const hidden = categories.some((c) => c.id === product?.categoryId && !c.active);
    if (!product || !product.active || hidden) {
      issues.push({ code: "unavailable", productId });
      continue;
    }
    const price = priceProduct(product, tier, settings);
    lines.push({
      productId,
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
  const exempt = Boolean(taxExempt && rate > 0 && customer?.role === "wholesale" && customer.status === "active" && customer.taxId);
  // Si el precio ya lo incluía, se descuenta; si se sumaba, no se suma.
  const taxDue = included ? (exempt ? -tax : 0) : exempt ? 0 : tax;

  if (customer?.role === "wholesale" && lines.length > 0 && subtotal < settings.wholesaleMinimumOrder) {
    issues.push({ code: "below_wholesale_minimum", minimum: settings.wholesaleMinimumOrder, subtotal });
  }

  return {
    tier,
    lines,
    totals: {
      listSubtotal,
      savings: listSubtotal - subtotal,
      subtotal,
      shipping,
      total: subtotal + shipping + taxDue,
      ...(rate > 0 && { tax: exempt ? 0 : tax, taxIncluded: included }),
      ...(exempt && { taxExempt: tax }),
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
