"use client";

/** Portada: en escritorio, cuatro cajas en fila; en móvil, tarjetas que se deslizan. */
import { useSyncExternalStore } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { offerSlides } from "@/lib/offers";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";
import { carousel } from "./shared";

/** El mismo corte que las clases lg: de Tailwind. */
const DESKTOP = "(min-width: 64rem)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function OfferBlocks() {
  const { products, categories, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  const list = offerSlides(offers, products, categories);
  const desktop = useSyncExternalStore(subscribe, () => window.matchMedia(DESKTOP).matches, () => false);

  return (
    <section aria-label="Ofertas">
      <div className={`${carousel} -mx-4 snap-mandatory scroll-px-4 px-4 pb-2 lg:mx-0 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:overflow-visible lg:p-0`}>
        {list.map(({ offer, product }) => (
          <OfferBlock key={product.id}
            className="h-64 w-[88%] shrink-0 snap-start rounded-2xl shadow-card sm:w-[48%] lg:aspect-[4/3] lg:h-auto lg:w-auto"
            slide={{ ...offerSlide(offer, product, priceOf(product), settings), split: desktop }}
            href={`/producto/${product.id}`}
            onAdd={() => setQuantity(product.id, quantityOf(product.id) + 1)} />
        ))}
      </div>
    </section>
  );
}
