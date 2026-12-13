"use client";

/** Portada: en móvil se deslizan; en pantallas anchas, una a todo el ancho y dos en grilla. */
import { useStore } from "@/components/store/StoreProvider";
import { offerSlides } from "@/lib/offers";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";
import { carousel } from "./shared";

export function OfferBlocks() {
  const { products, categories, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  const list = offerSlides(offers, products, categories);

  return (
    <section aria-label="Ofertas"
      className={`${carousel} -mx-4 snap-mandatory scroll-px-4 px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0`}>
      {list.map(({ offer, product }, index) => (
        <OfferBlock key={product.id}
          className={`h-64 w-[88%] shrink-0 snap-start sm:w-auto ${
            index === 0 ? "sm:col-span-2 md:h-90" : list.length === 2 ? "sm:col-span-2 sm:h-56" : "sm:h-56 md:h-64"}`}
          slide={offerSlide(offer, product, priceOf(product), settings)}
          href={`/producto/${product.id}`}
          onAdd={() => setQuantity(product.id, quantityOf(product.id) + 1)} />
      ))}
    </section>
  );
}
