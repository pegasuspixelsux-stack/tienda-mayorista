/** Validación de las cuentas internas (navegador y servidor). */
import type { AccountStatus, StaffRole, UserProfile } from "../types";
import { isStaffRole } from "./permissions";

export interface StaffInput {
  id?: string;
  displayName: string;
  email: string;
  role: StaffRole;
  status: AccountStatus;
  /** Obligatoria al crear con Firebase; vacía = no cambiar. */
  password?: string;
}

export const MIN_STAFF_PASSWORD = 8;

export function parseStaff(body: unknown): StaffInput | null {
  if (typeof body !== "object" || body === null) return null;
  const { id, displayName, email, role, status, password } = body as Record<string, unknown>;
  if (id !== undefined && (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id))) return null;
  if (typeof displayName !== "string" || !displayName.trim() || displayName.length > 100) return null;
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return null;
  if (!isStaffRole(role) || (status !== "active" && status !== "suspended")) return null;
  if (password !== undefined && password !== "" &&
      (typeof password !== "string" || password.length < MIN_STAFF_PASSWORD)) return null;
  return {
    ...(id !== undefined && { id }),
    displayName: displayName.trim(),
    email: email.trim().toLowerCase(),
    role,
    status,
    ...(typeof password === "string" && password && { password }),
  };
}

/** Motivo por el que no se puede aplicar el cambio, o null. */
export function staffChangeError(
  input: StaffInput,
  users: readonly UserProfile[],
  actingId: string,
): string | null {
  const current = users.find((u) => u.id === input.id);
  if (users.some((u) => u.id !== input.id && u.email === input.email)) return "Ese correo ya está en uso.";
  if (current && !isStaffRole(current.role)) return "Esa cuenta es de un cliente.";
  const keepsAdmin = input.role === "admin" && input.status === "active";
  if (input.id === actingId && !keepsAdmin) return "No puedes quitarte tus propios permisos.";
  const others = users.some((u) => u.id !== input.id && u.role === "admin" && u.status === "active");
  return keepsAdmin || others ? null : "Debe quedar al menos un administrador activo.";
}
