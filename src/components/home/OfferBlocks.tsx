"use client";

/** Portada: en escritorio, una sola caja con las ofertas en fila; en móvil, tarjetas que se deslizan. */
import { useStore } from "@/components/store/StoreProvider";
import { offerSlides } from "@/lib/offers";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";
import { carousel } from "./shared";

export function OfferBlocks() {
  const { products, categories, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  const list = offerSlides(offers, products, categories);

  return (
    <section aria-label="Ofertas" className="lg:overflow-hidden lg:rounded-2xl lg:shadow-card">
      <div className={`${carousel} -mx-4 snap-mandatory scroll-px-4 px-4 pb-2 lg:mx-0 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:gap-0 lg:overflow-visible lg:p-0`}>
        {list.map(({ offer, product }) => (
          <OfferBlock key={product.id}
            className="h-64 w-[88%] shrink-0 snap-start rounded-2xl shadow-card sm:w-[48%] lg:h-96 lg:w-auto lg:rounded-none lg:shadow-none"
            slide={offerSlide(offer, product, priceOf(product), settings)}
            href={`/producto/${product.id}`}
            onAdd={() => setQuantity(product.id, quantityOf(product.id) + 1)} />
        ))}
      </div>
    </section>
  );
}
