/** Reglas del PIN, compartidas entre navegador y servidor. */
export const PIN_PATTERN = /^\d{4}$/;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MS = 15 * 60 * 1000;
