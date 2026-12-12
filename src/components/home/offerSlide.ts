/** Convierte una oferta y su producto en los datos de la composición. */
import { formatMoney, type PriceResult } from "@/lib/pricing";
import type { OfferSlideProps } from "@/remotion/OfferSlideComposition";
import type { FrontOffer, Product, StoreSettings } from "@/types";

const sized = (url: string) =>
  url.startsWith("https://ik.imagekit.io/") ? `${url}${url.includes("?") ? "&" : "?"}tr=w-800` : url;

export function offerSlide(
  offer: FrontOffer,
  product: Product,
  price: PriceResult,
  settings: Pick<StoreSettings, "currency" | "locale">,
): OfferSlideProps {
  const image = product.transparentImageUrl || product.imageUrls[0];
  return {
    badge: offer.badge,
    title: offer.title || product.name,
    subtitle: offer.subtitle || product.unit,
    price: formatMoney(price.unitPrice, settings),
    listPrice: price.savingsPerUnit > 0 ? formatMoney(price.listPrice, settings) : "",
    imageUrl: image ? sized(image) : "",
    cutout: Boolean(product.transparentImageUrl),
    corner: offer.corner,
    tone: offer.tone,
  };
}
