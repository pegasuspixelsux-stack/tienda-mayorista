/** Roles internos y qué secciones del panel ve cada uno. */
import type { StaffRole, UserProfile } from "../types";

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Administrador General",
  picker: "Preparador de Pedidos",
  catalog: "Gestor de Catálogo",
};

export const isStaffRole = (role: unknown): role is StaffRole =>
  role === "admin" || role === "picker" || role === "catalog";

export const isActiveStaff = <T extends Pick<UserProfile, "role" | "status">>(
  user: T | null,
): user is T & { role: StaffRole } => !!user && isStaffRole(user.role) && user.status === "active";

export type Section =
  | "orders" | "products" | "categories" | "customers" | "levels" | "team" | "insights" | "settings";

export const SECTIONS: { id: Section; href: string; label: string }[] = [
  { id: "orders", href: "/admin", label: "Pedidos" },
  { id: "products", href: "/admin/productos", label: "Productos" },
  { id: "categories", href: "/admin/categorias", label: "Categorías" },
  { id: "customers", href: "/admin/clientes", label: "Clientes Mayoristas" },
  { id: "levels", href: "/admin/niveles", label: "Niveles de Precios" },
  { id: "team", href: "/admin/usuarios", label: "Usuarios del Tablero" },
  { id: "insights", href: "/admin/inteligencia", label: "Inteligencia" },
  { id: "settings", href: "/admin/configuracion", label: "Configuración" },
];

const ACCESS: Record<StaffRole, readonly Section[]> = {
  admin: SECTIONS.map((s) => s.id),
  picker: ["orders", "products"],
  catalog: ["products", "categories"],
};

export const sectionsFor = (role: StaffRole) => SECTIONS.filter((s) => ACCESS[role].includes(s.id));
export const homeFor = (role: StaffRole) => sectionsFor(role)[0].href;
export const canSee = (role: StaffRole, section: Section) => ACCESS[role].includes(section);
export const canEditCatalog = (role: StaffRole) => role === "admin" || role === "catalog";

export function sectionOf(path: string): Section | null {
  if (path === "/admin" || path.startsWith("/admin/pedidos")) return "orders";
  return SECTIONS.find((s) => s.href !== "/admin" && (path === s.href || path.startsWith(`${s.href}/`)))?.id ?? null;
}

export function canAccess(role: StaffRole, path: string): boolean {
  const section = sectionOf(path);
  if (!section || !canSee(role, section)) return false;
  // Sin permiso de edición solo se ve el listado de productos.
  return section !== "products" || canEditCatalog(role) || path === "/admin/productos";
}
