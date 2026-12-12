/** EAN-13 (GS1): validación, generación de códigos internos y codificación de barras. */

/** Los prefijos 200-299 están reservados por GS1 para uso interno. */
export const INTERNAL_EAN_PREFIX = "200";

/** Dígito verificador módulo 10 de los 12 primeros dígitos (pesos 1,3,1,3...). */
function checkDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

export function validateEAN13(code: string): boolean {
  return /^\d{13}$/.test(code) && checkDigit(code) === Number(code[12]);
}

export function isInternalEAN13(code: string): boolean {
  return validateEAN13(code) && code.startsWith("2");
}

/**
 * prefijo + secuencia rellenada hasta 12 dígitos + verificador.
 *
 * La función es pura: `sequence` debe salir de un contador persistente
 * (counters/ean13, incrementado en una transacción) para no repetir códigos.
 */
export function generateEAN13(prefix: string = INTERNAL_EAN_PREFIX, sequence: number): string {
  if (!/^\d{1,11}$/.test(prefix)) throw new Error("Prefijo EAN inválido.");
  const width = 12 - prefix.length;
  if (!Number.isInteger(sequence) || sequence < 0 || String(sequence).length > width) {
    throw new Error(`La secuencia debe ser un entero de hasta ${width} dígitos.`);
  }
  const body = prefix + String(sequence).padStart(width, "0");
  return body + checkDigit(body);
}

const L_CODES = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];
// R es el complemento de L; G es R en orden inverso.
const R_CODES = L_CODES.map((code) => [...code].map((bit) => (bit === "1" ? "0" : "1")).join(""));
const G_CODES = R_CODES.map((code) => [...code].reverse().join(""));

/** Paridad de la mitad izquierda según el primer dígito. */
const PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

/** 95 módulos: "1" es barra y "0" es espacio. */
export function encodeEAN13(code: string): string {
  if (!validateEAN13(code)) throw new Error(`EAN-13 inválido: ${code}`);
  const digits = [...code].map(Number);
  const parity = PARITY[digits[0]];
  const left = digits
    .slice(1, 7)
    .map((d, i) => (parity[i] === "L" ? L_CODES[d] : G_CODES[d]))
    .join("");
  const right = digits.slice(7).map((d) => R_CODES[d]).join("");
  return `101${left}01010${right}101`;
}
