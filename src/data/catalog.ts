/**
 * Datos semilla: comercio, categorías, productos y usuarios de demostración.
 * Imports relativos para que también funcione desde scripts/seed.ts.
 */

import { DEFAULT_TIER_DISCOUNTS } from "../lib/pricing";
import type {
  Category,
  PriceTier,
  Product,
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
  category("limpieza", "Limpieza", 3),
  category("cuidado-personal", "Cuidado personal", 4),
  category("snacks", "Snacks y dulces", 5),
  category("desechables", "Desechables", 6),
];

/** [id, categoría, nombre, presentación, precio público] */
type Row = [string, string, string, string, number];

const rows: Row[] = [
  ["beb-001", "bebidas", "Agua purificada 600 ml", "Caja x 24", 720],
  ["beb-002", "bebidas", "Refresco de cola 2 L", "Paquete x 8", 1280],
  ["beb-003", "bebidas", "Jugo de naranja 1 L", "Caja x 12", 1860],
  ["beb-004", "bebidas", "Café molido tostado 500 g", "Unidad", 890],
  ["des-001", "despensa", "Arroz grano largo 5 kg", "Saco", 940],
  ["des-002", "despensa", "Frijol negro 1 kg", "Paquete x 10", 2150],
  ["des-003", "despensa", "Aceite vegetal 900 ml", "Caja x 12", 2760],
  ["des-004", "despensa", "Azúcar estándar 2 kg", "Paquete x 6", 1390],
  ["des-005", "despensa", "Pasta espagueti 500 g", "Caja x 20", 1600],
  ["lim-001", "limpieza", "Detergente en polvo 3 kg", "Unidad", 1120],
  ["lim-002", "limpieza", "Cloro concentrado 3.8 L", "Caja x 4", 1340],
  ["lim-003", "limpieza", "Lavaplatos líquido 750 ml", "Caja x 12", 2280],
  ["lim-004", "limpieza", "Cera líquida para pisos 1 L", "Unidad", 640],
  ["cui-001", "cuidado-personal", "Papel higiénico doble hoja", "Paquete x 48", 2490],
  ["cui-002", "cuidado-personal", "Jabón de tocador 150 g", "Paquete x 12", 980],
  ["cui-003", "cuidado-personal", "Champú familiar 1 L", "Unidad", 760],
  ["cui-004", "cuidado-personal", "Crema dental 120 ml", "Paquete x 6", 1180],
  ["sna-001", "snacks", "Galletas surtidas", "Caja x 24", 1440],
  ["sna-002", "snacks", "Papas fritas 45 g", "Caja x 30", 1950],
  ["sna-003", "snacks", "Chocolate de leche 25 g", "Display x 24", 1680],
  ["sna-004", "snacks", "Gomitas frutales 1 kg", "Bolsa", 720],
  ["dsc-001", "desechables", "Vasos plásticos 12 oz", "Paquete x 1000", 2980],
  ["dsc-002", "desechables", "Platos biodegradables 9 in", "Paquete x 500", 3450],
  ["dsc-003", "desechables", "Bolsas de basura 30 gal", "Paquete x 100", 1520],
];

export const seedProducts: Product[] = rows.map(([id, categoryId, name, unit, basePrice]) => ({
  id,
  name,
  categoryId,
  unit,
  description: `${name}. Presentación: ${unit}.`,
  basePrice,
  imageUrls: [],
  active: true,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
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
  favoriteProductIds: [],
  createdAt: CREATED_AT,
  ...extra,
});

export const seedUsers: UserProfile[] = [
  user("admin", "admin", 1, "Administración", "01"),
  user("deposito", "picker", 1, "Pablo Depósito", "02"),
  user("catalogo", "catalog", 1, "Carla Catálogo", "03"),
  user("may-esquina", "wholesale", 2, "Rosa Peña", "21", {
    businessName: "Abarrotes La Esquina",
    address: "Calle 5 #210",
    favoriteProductIds: ["beb-001", "des-001", "sna-001"],
  }),
  user("may-sol", "wholesale", 3, "Carlos Rivas", "22", {
    businessName: "Minimarket El Sol",
    address: "Av. Central 1020",
  }),
  user("may-norte", "wholesale", 4, "Marta Solís", "23", {
    businessName: "Comercial del Norte",
    address: "Zona Industrial, Nave 12",
  }),
  user("may-puerto", "wholesale", 5, "Jorge Lara", "24", {
    businessName: "Mayoreo Puerto",
    address: "Muelle 3, Local 7",
  }),
  user("may-loma", "wholesale", 2, "Elena Cruz", "25", {
    businessName: "Tienda La Loma",
    status: "suspended",
    address: "Camino a la Loma 77",
  }),
];
