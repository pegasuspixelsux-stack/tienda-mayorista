/**
 * Modelos de dominio y esquema de Firestore.
 *
 * Convenciones:
 * - Dinero: enteros en unidad mínima (centavos). Nunca decimales.
 * - Porcentajes: número de 0 a 100 (admite decimales, p. ej. 7.5).
 * - Fechas: milisegundos desde epoch (serializables entre cliente y servidor).
 */

export type Cents = number;
export type EpochMs = number;

export const PRICE_TIERS = [1, 2, 3, 4, 5] as const;
export type PriceTier = (typeof PRICE_TIERS)[number];

export type StaffRole = "admin" | "picker" | "catalog";
export type AccountRole = "retail" | "wholesale";
/** En un pedido, "guest" es una compra sin cuenta. */
export type CustomerType = AccountRole | "guest";
export type UserRole = StaffRole | AccountRole;
export type AccountStatus = "active" | "suspended";

export type PaymentMethod = "transfer" | "cash_on_delivery" | "card_on_delivery" | "external_gateway";
export type PaymentTerms = "prepaid" | "net_7" | "net_15" | "net_30";

/** Descuento (%) de cada nivel. */
export type TierDiscounts = Record<PriceTier, number>;

/** Ajuste propio de un producto para un nivel: porcentaje o precio fijo. */
export type TierOverride =
  | { type: "percent"; value: number }
  | { type: "price"; value: Cents };

// ---------------------------------------------------------------------------
// Colecciones
// ---------------------------------------------------------------------------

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
  paymentTerms: PaymentTerms;
  creditLimit: Cents;
  favoriteProductIds: string[];
  createdAt: EpochMs;
  lastOrderAt?: EpochMs;
  /** Último acceso al panel (solo personal). */
  lastLoginAt?: EpochMs;
}

/**
 * pinCredentials/{telefonoE164}
 * Solo accesible con Admin SDK: las reglas niegan todo acceso desde el cliente.
 */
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
  /** Sustituye el porcentaje global solo en los niveles indicados. */
  tierDiscounts?: Partial<TierDiscounts>;
  imageUrl?: string;
  icon?: string;
}

/** products/{id} (lectura pública: no guardar aquí datos sensibles como el costo) */
export interface Product {
  id: string;
  name: string;
  sku: string;
  /** 13 dígitos con verificador GS1, único (ver eanIndex). */
  ean13: string;
  brand?: string;
  /** Contenido neto, p. ej. "500 ml" o "1 kg". */
  quantity?: string;
  categoryId: string;
  description: string;
  /** Unidad de venta visible, p. ej. "Caja x 12". */
  unit: string;
  stock: number;
  /** Umbral de alerta de quiebre de stock. */
  minStock: number;
  /** Precio de lista (Nivel 1). */
  basePrice: Cents;
  tierOverrides?: Partial<Record<PriceTier, TierOverride>>;
  /** URLs externas (ImageKit.io). La primera es la principal. */
  imageUrls: string[];
  active: boolean;
  /** Unidades vendidas (la mantiene el backend); ordena los más vendidos. */
  salesCount?: number;
  /** Visitas a la ficha; la tienda solo puede sumar de uno en uno. */
  viewsCount?: number;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** productCosts/{productId} (solo admin) */
export interface ProductCost {
  productId: string;
  cost: Cents;
}

export type OrderStatus =
  | "pending"
  | "preparing"
  | "en_route"
  | "delivered"
  | "cancelled";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pendiente",
  preparing: "En Preparación",
  en_route: "En Ruta",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

/** Foto del producto y su precio en el momento de la compra. */
export interface OrderLine {
  productId: string;
  sku: string;
  ean13: string;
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
  /** Suma a precio de lista. */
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
}

/** eanIndex/{ean13} (solo admin): garantiza que el código no se repita. */
export interface EanIndexEntry {
  productId: string;
}

/** ean_catalog/{ean13} (solo admin): caché de consultas externas. */
export interface EanCatalogEntry {
  ean13: string;
  name: string;
  brand?: string;
  quantity?: string;
  imageUrl?: string;
  categorySuggested?: string;
  source: "openfoodfacts" | "openproductsfacts";
  fetchedAt: EpochMs;
}

/** counters/ean13 (solo admin): última secuencia usada en códigos internos. */
export interface EanCounter {
  last: number;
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
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  notes: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** orderCosts/{orderId} (solo admin): base del margen estimado. */
export interface OrderCost {
  orderId: string;
  /** Costo unitario por productId al momento de la venta. */
  unitCosts: Record<string, Cents>;
  totalCost: Cents;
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
  paymentMethods: Record<PaymentMethod, boolean>;
  /** Admite {pedido}, {cliente}, {total}, {estado}. */
  whatsappTemplate: string;
  /** Textos públicos de la página de ayuda. */
  deliveryHours?: string;
  purchaseTerms?: string;
  tierNames?: Partial<Record<PriceTier, string>>;
  /** WhatsApp al que el cliente puede avisar su pedido. */
  alertsPhone?: string;
  maintenance?: boolean;
}
