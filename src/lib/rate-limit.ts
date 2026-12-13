/** Ventana fija: cuántos intentos van y si este entra. */
export interface RateWindow {
  count: number;
  resetAt: number;
}

export function nextWindow(previous: RateWindow | undefined, now: number, limit: number, windowMs: number) {
  const current = previous && previous.resetAt > now ? previous : { count: 0, resetAt: now + windowMs };
  const allowed = current.count < limit;
  return { allowed, window: { count: current.count + (allowed ? 1 : 0), resetAt: current.resetAt } };
}
