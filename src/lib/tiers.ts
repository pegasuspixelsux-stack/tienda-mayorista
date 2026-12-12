import type { PriceTier, StoreSettings } from "../types";

export const DEFAULT_TIER_NAMES: Record<PriceTier, string> = {
  1: "Público / Base",
  2: "Comercio Chico",
  3: "Distribuidor",
  4: "Mayorista Plus",
  5: "VIP / Volumen",
};

export const tierName = (settings: Pick<StoreSettings, "tierNames">, tier: PriceTier) =>
  settings.tierNames?.[tier] || DEFAULT_TIER_NAMES[tier];
