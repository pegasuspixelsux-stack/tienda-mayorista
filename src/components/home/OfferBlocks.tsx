"use client";

/** Portada: una oferta a todo el ancho y dos en grilla. */
import { useStore } from "@/components/store/StoreProvider";
import { defaultOffers } from "@/lib/offers";
import type { FrontOffer, Product } from "@/types";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";

export function OfferBlocks() {
  const { products, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  const withProduct = (list: FrontOffer[]): { offer: FrontOffer; product: Product }[] =>
    list.flatMap((offer) => {
      const product = products.find((p) => p.id === offer.productId);
      return product ? [{ offer, product }] : [];
    });
  const configured = withProduct(offers);
  const list = configured.length ? configured : withProduct(defaultOffers(products));

  return (
    <section aria-label="Ofertas" className="grid gap-3 sm:grid-cols-2">
      {list.map(({ offer, product }, index) => (
        <OfferBlock key={product.id}
          className={index === 0 ? "h-64 sm:col-span-2 md:h-90" : list.length === 2 ? "h-56 sm:col-span-2" : "h-56 md:h-64"}
          slide={offerSlide(offer, product, priceOf(product), settings)}
          href={`/producto/${product.id}`}
          onAdd={() => setQuantity(product.id, quantityOf(product.id) + 1)} />
      ))}
    </section>
  );
}
