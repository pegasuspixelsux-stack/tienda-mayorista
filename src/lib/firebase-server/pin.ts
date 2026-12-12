/**
 * Hash del PIN mayorista. Solo servidor (usa node:crypto).
 *
 * Un PIN de 4 dígitos tiene 10.000 combinaciones: el hash por sí solo no lo
 * protege. La defensa es (1) el secreto PIN_PEPPER fuera de la base de datos,
 * (2) bloqueo tras intentos fallidos y (3) pinCredentials inaccesible al cliente.
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PIN_PATTERN } from "../pin-policy";


function derive(pin: string, salt: string, pepper: string): Buffer {
  if (!pepper) throw new Error("PIN_PEPPER no está configurado.");
  return scryptSync(`${pin}:${pepper}`, salt, 32);
}

export function hashPin(pin: string, pepper: string): { pinHash: string; salt: string } {
  if (!PIN_PATTERN.test(pin)) throw new Error("El PIN debe tener exactamente 4 dígitos.");
  const salt = randomBytes(16).toString("hex");
  return { salt, pinHash: derive(pin, salt, pepper).toString("hex") };
}

export function verifyPin(
  pin: string,
  stored: { pinHash: string; salt: string },
  pepper: string,
): boolean {
  if (!PIN_PATTERN.test(pin)) return false;
  const expected = Buffer.from(stored.pinHash, "hex");
  const actual = derive(pin, stored.salt, pepper);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
