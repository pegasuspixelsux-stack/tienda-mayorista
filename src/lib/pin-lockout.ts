import { PIN_LOCK_MS, PIN_MAX_ATTEMPTS } from "./pin-policy";

/** Tras 4 bloqueos (20 fallos seguidos) solo el admin puede desbloquear. */
const PIN_HARD_LIMIT = PIN_MAX_ATTEMPTS * 4;

export function nextPinFailure(previousFailures: number, now: number) {
  const failedAttempts = previousFailures + 1;
  let lockedUntil: number | null = null;
  if (failedAttempts >= PIN_HARD_LIMIT) {
    lockedUntil = Number.MAX_SAFE_INTEGER;
  } else if (failedAttempts % PIN_MAX_ATTEMPTS === 0) {
    lockedUntil = now + PIN_LOCK_MS * 2 ** (failedAttempts / PIN_MAX_ATTEMPTS - 1);
  }
  return { failedAttempts, lockedUntil };
}
