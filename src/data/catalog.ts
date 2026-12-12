/**
 * Datos semilla: comercio, categorías, productos y usuarios de demostración.
 * Imports relativos para que también funcione desde scripts/seed.ts.
 */

import { generateEAN13 } from "../lib/ean13";
import { DEFAULT_TIER_DISCOUNTS } from "../lib/pricing";
import type {
  Category,
  PaymentTerms,
  PriceTier,
  Product,
  ProductCost,
  StoreSettings,
  UserProfile,
} from "../types";

/** Fecha fija para que el catálogo sea estable entre ejecuciones. */
const CREATED_AT = Date.UTC(2026, 6, 1);

export const seedSettings: StoreSettings = {
  businessName: "Distribuidora Central",
  phone: "+15550100000",
  address: "Av. del Comercio 1200, Bodega 4",
  currency: "USD",
  locale: "es-US",
  shippingFee: 600,
  wholesaleMinimumOrder: 10_000,
  tierDiscounts: DEFAULT_TIER_DISCOUNTS,
  paymentMethods: { transfer: true, cash_on_delivery: true, card_on_delivery: true, external_gateway: false },
  whatsappTemplate: "Hola {cliente}, tu pedido {pedido} por {total} está: {estado}.",
};

const category = (
  id: string,
  name: string,
  sortOrder: number,
  extra: Partial<Category> = {},
): Category => ({ id, name, slug: id, sortOrder, active: true, ...extra });

export const seedCategories: Category[] = [
  category("bebidas", "Bebidas", 1),
  category("despensa", "Despensa", 2),
  category("limpieza", "Limpieza", 3, { tierDiscounts: { 3: 12, 4: 18, 5: 25 } }),
  category("cuidado-personal", "Cuidado personal", 4),
  category("snacks", "Snacks y dulces", 5),
  category("desechables", "Desechables", 6),
];

/** [sku, categoría, nombre, unidad, precio, costo, stock, stock mínimo] */
type Row = [string, string, string, string, number, number, number, number];

const rows: Row[] = [
  ["BEB-001", "bebidas", "Agua purificada 600 ml", "Caja x 24", 720, 480, 180, 40],
  ["BEB-002", "bebidas", "Refresco de cola 2 L", "Paquete x 8", 1280, 930, 95, 30],
  ["BEB-003", "bebidas", "Jugo de naranja 1 L", "Caja x 12", 1860, 1340, 8, 20],
  ["BEB-004", "bebidas", "Café molido tostado 500 g", "Unidad", 890, 590, 64, 15],
  ["DES-001", "despensa", "Arroz grano largo 5 kg", "Saco", 940, 710, 140, 30],
  ["DES-002", "despensa", "Frijol negro 1 kg", "Paquete x 10", 2150, 1620, 52, 15],
  ["DES-003", "despensa", "Aceite vegetal 900 ml", "Caja x 12", 2760, 2180, 36, 12],
  ["DES-004", "despensa", "Azúcar estándar 2 kg", "Paquete x 6", 1390, 1070, 0, 18],
  ["DES-005", "despensa", "Pasta espagueti 500 g", "Caja x 20", 1600, 1140, 77, 20],
  ["LIM-001", "limpieza", "Detergente en polvo 3 kg", "Unidad", 1120, 760, 88, 20],
  ["LIM-002", "limpieza", "Cloro concentrado 3.8 L", "Caja x 4", 1340, 880, 6, 12],
  ["LIM-003", "limpieza", "Lavaplatos líquido 750 ml", "Caja x 12", 2280, 1560, 41, 10],
  ["LIM-004", "limpieza", "Cera líquida para pisos 1 L", "Unidad", 640, 430, 58, 8],
  ["CUI-001", "cuidado-personal", "Papel higiénico doble hoja", "Paquete x 48", 2490, 1830, 70, 20],
  ["CUI-002", "cuidado-personal", "Jabón de tocador 150 g", "Paquete x 12", 980, 640, 120, 25],
  ["CUI-003", "cuidado-personal", "Champú familiar 1 L", "Unidad", 760, 490, 33, 10],
  ["CUI-004", "cuidado-personal", "Crema dental 120 ml", "Paquete x 6", 1180, 800, 47, 15],
  ["SNA-001", "snacks", "Galletas surtidas", "Caja x 24", 1440, 980, 62, 15],
  ["SNA-002", "snacks", "Papas fritas 45 g", "Caja x 30", 1950, 1380, 29, 25],
  ["SNA-003", "snacks", "Chocolate de leche 25 g", "Display x 24", 1680, 1210, 4, 10],
  ["SNA-004", "snacks", "Gomitas frutales 1 kg", "Bolsa", 720, 450, 55, 8],
  ["DSC-001", "desechables", "Vasos plásticos 12 oz", "Paquete x 1000", 2980, 2100, 22, 6],
  ["DSC-002", "desechables", "Platos biodegradables 9 in", "Paquete x 500", 3450, 2520, 14, 5],
  ["DSC-003", "desechables", "Bolsas de basura 30 gal", "Paquete x 100", 1520, 990, 93, 20],
];

export const productIdFromSku = (sku: string) => sku.toLowerCase();

export const seedProducts: Product[] = rows.map(
  ([sku, categoryId, name, unit, basePrice, , stock, minStock], index) => ({
    id: productIdFromSku(sku),
    name,
    sku,
    // Códigos internos (prefijo 200): los productos demo no son reales.
    ean13: generateEAN13(undefined, index + 1),
    categoryId,
    unit,
    description: `${name}. Presentación: ${unit}.`,
    basePrice,
    stock,
    minStock,
    imageUrls: [],
    active: true,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    // Ejemplos de ajuste propio por producto.
    ...(sku === "DES-001" && {
      tierOverrides: { 5: { type: "price" as const, value: 750 } },
    }),
    ...(sku === "BEB-002" && {
      tierOverrides: { 4: { type: "percent" as const, value: 18 } },
    }),
  }),
);

export const seedProductCosts: ProductCost[] = rows.map(([sku, , , , , cost]) => ({
  productId: productIdFromSku(sku),
  cost,
}));

const user = (
  id: string,
  role: UserProfile["role"],
  priceTier: PriceTier,
  displayName: string,
  phoneSuffix: string,
  extra: Partial<UserProfile> = {},
): UserProfile => ({
  id,
  role,
  priceTier,
  displayName,
  status: "active",
  // Números del rango 555-01XX, reservado para ficción.
  phone: `+155501000${phoneSuffix}`,
  email: `${id}@demo.example`,
  paymentTerms: "prepaid",
  creditLimit: 0,
  favoriteProductIds: [],
  createdAt: CREATED_AT,
  ...extra,
});

const credit = (paymentTerms: PaymentTerms, creditLimit: number) => ({ paymentTerms, creditLimit });

export const seedUsers: UserProfile[] = [
  user("admin", "admin", 1, "Administración", "01"),
  user("deposito", "picker", 1, "Pablo Depósito", "02"),
  user("catalogo", "catalog", 1, "Carla Catálogo", "03"),
  user("cliente-ana", "retail", 1, "Ana Torres", "11", { address: "Calle Olmo 45" }),
  user("cliente-luis", "retail", 1, "Luis Méndez", "12", { address: "Pasaje Río 8" }),
  user("may-esquina", "wholesale", 2, "Rosa Peña", "21", {
    businessName: "Abarrotes La Esquina",
    address: "Calle 5 #210",
    favoriteProductIds: ["beb-001", "des-001", "sna-001"],
    ...credit("net_7", 150_000),
  }),
  user("may-sol", "wholesale", 3, "Carlos Rivas", "22", {
    businessName: "Minimarket El Sol",
    address: "Av. Central 1020",
    ...credit("net_15", 300_000),
  }),
  user("may-norte", "wholesale", 4, "Marta Solís", "23", {
    businessName: "Comercial del Norte",
    address: "Zona Industrial, Nave 12",
    ...credit("net_30", 800_000),
  }),
  user("may-puerto", "wholesale", 5, "Jorge Lara", "24", {
    businessName: "Mayoreo Puerto",
    address: "Muelle 3, Local 7",
    ...credit("net_30", 1_500_000),
  }),
  user("may-loma", "wholesale", 2, "Elena Cruz", "25", {
    businessName: "Tienda La Loma",
    status: "suspended",
    address: "Camino a la Loma 77",
  }),
];
