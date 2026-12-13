/**
 * Modelos de dominio y esquema de Firestore.
 *
 * Convenciones:
 * - Dinero: enteros en unidad mínima (centavos). Nunca decimales.
 * - Porcentajes: número de 0 a 100 (admite decimales, p. ej. 7.5).
 * - Fechas: milisegundos desde epoch.
 */

export type Cents = number;
export type EpochMs = number;

export const PRICE_TIERS = [1, 2, 3, 4, 5] as const;
export type PriceTier = (typeof PRICE_TIERS)[number];

export type StaffRole = "admin" | "picker" | "catalog";
export type UserRole = StaffRole | "wholesale";
/** En un pedido, "guest" es una compra sin cuenta. */
export type CustomerType = "guest" | "wholesale";
export type AccountStatus = "active" | "suspended";

export type PaymentMethod = "mercado_pago" | "cash" | "check" | "transfer";
export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  mercado_pago: "Mercado Pago",
  cash: "Efectivo",
  check: "Cheque",
  transfer: "Transferencia bancaria",
};
export const PAYMENT_METHODS = Object.keys(PAYMENT_LABELS) as PaymentMethod[];

/** Descuento (%) de cada nivel. El nivel 1 es el precio público. */
export type TierDiscounts = Record<PriceTier, number>;

/** users/{uid} */
export interface UserProfile {
  id: string;
  role: UserRole;
  status: AccountStatus;
  priceTier: PriceTier;
  displayName: string;
  businessName?: string;
  email?: string;
  /** Formato E.164, p. ej. +15550100001 */
  phone?: string;
  address?: string;
  /** RUT: permite al mayorista comprar sin impuesto. Solo lo asigna un administrador. */
  taxId?: string;
  favoriteProductIds: string[];
  createdAt: EpochMs;
  lastOrderAt?: EpochMs;
  /** Último acceso al panel (solo personal). */
  lastLoginAt?: EpochMs;
}

/** pinCredentials/{telefonoE164}: solo Admin SDK. */
export interface PinCredential {
  uid: string;
  pinHash: string;
  salt: string;
  failedAttempts: number;
  lockedUntil: EpochMs | null;
  updatedAt: EpochMs;
}

/** categories/{id} */
export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  active: boolean;
  imageUrl?: string;
  icon?: string;
}

/** products/{id} (lectura pública) */
export interface Product {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  /** Presentación visible, p. ej. "Caja x 12" o "500 ml". */
  unit: string;
  /** Precio público (Nivel 1). */
  basePrice: Cents;
  /** URLs externas (ImageKit.io). La primera es la principal. */
  imageUrls: string[];
  /** PNG sin fondo de la foto principal, para las ofertas de portada. */
  transparentImageUrl?: string;
  active: boolean;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export type OfferCorner = "top-right" | "bottom-left" | "top-left" | "bottom-right";
export type OfferTone = "amber" | "green" | "cobalt" | "red" | "violet";

export interface FrontOffer {
  productId: string;
  badge: string;
  /** Vacío: nombre del producto. */
  title: string;
  /** Vacío: presentación. */
  subtitle: string;
  /** Precio público durante la oferta. */
  promoPrice?: Cents;
  corner: OfferCorner;
  tone: OfferTone;
}

export type OrderStatus = "pending_payment" | "paid" | "delivering" | "cancelled";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de Pago",
  paid: "Pago Confirmado / Listo para Salir",
  delivering: "En Reparto / Entregado",
  cancelled: "Cancelado",
};

/** Foto del producto y su precio en el momento de la compra. */
export interface OrderLine {
  productId: string;
  name: string;
  categoryId: string;
  unit: string;
  quantity: number;
  listUnitPrice: Cents;
  unitPrice: Cents;
  discountPercent: number;
  lineTotal: Cents;
}

export interface OrderTotals {
  /** Suma a precio público. */
  listSubtotal: Cents;
  /** Ahorro por nivel de precio. */
  savings: Cents;
  subtotal: Cents;
  shipping: Cents;
  total: Cents;
  /** Impuesto sobre los productos; ausente si la tienda no cobra. */
  tax?: Cents;
  /** true: ya estaba dentro de los precios y no se suma al total. */
  taxIncluded?: boolean;
  /** Impuesto que no se cobró por comprar con RUT. */
  taxExempt?: Cents;
}

/** orders/{id} (se crea y modifica solo desde el backend) */
export interface Order {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerType: CustomerType;
  priceTier: PriceTier;
  status: OrderStatus;
  lines: OrderLine[];
  totals: OrderTotals;
  /** RUT con el que se pidió no pagar impuesto. */
  taxId?: string;
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  notes: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** settings/store (lectura pública) */
export interface StoreSettings {
  businessName: string;
  /** Título de la pestaña; vacío = el nombre del comercio. */
  siteTitle?: string;
  /** Icono cuadrado: cabecera y pestaña. */
  iconUrl?: string;
  /** Logo horizontal y si la cabecera lo muestra en lugar del icono y el título. */
  logoUrl?: string;
  headerStyle?: "name" | "logo";
  /** WhatsApp del negocio. */
  phone: string;
  address: string;
  /** Código ISO 4217. */
  currency: string;
  /** Etiqueta BCP 47 para formatear importes y fechas. */
  locale: string;
  shippingFee: Cents;
  /** Impuesto (%) sobre los productos; 0 o ausente = sin impuesto. */
  taxPercent?: number;
  taxIncluded?: boolean;
  wholesaleMinimumOrder: Cents;
  tierDiscounts: TierDiscounts;
  tierNames?: Partial<Record<PriceTier, string>>;
  /** Datos de la cuenta para transferencias. */
  bankDetails?: string;
  /** Link de pago o alias de Mercado Pago. */
  mercadoPago?: string;
  maintenance?: boolean;
}
