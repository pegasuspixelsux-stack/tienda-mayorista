export const DEFAULT_PHONE_PREFIX = process.env.NEXT_PUBLIC_DEFAULT_PHONE_PREFIX || "+1";

/** Convierte lo tecleado a E.164, o null si no parece un teléfono. */
export function normalizePhone(input: string, prefix: string = DEFAULT_PHONE_PREFIX): string | null {
  const trimmed = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  const full = trimmed.startsWith("+") ? `+${digits}` : `${prefix}${digits}`;
  return digits.length >= 7 && /^\+\d{8,15}$/.test(full) ? full : null;
}
