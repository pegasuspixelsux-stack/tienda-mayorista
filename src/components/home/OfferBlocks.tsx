"use client";

/** Portada: las ofertas en un solo slide a todo el ancho, que rota solo.
 * "compact": la segunda tanda, a media altura y en orden inverso. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { offerSlides } from "@/lib/offers";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";
import { StoreMark } from "./StoreMark";
import { carousel } from "./shared";

const SECONDS = 6;
const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function OfferBlocks({ compact = false }: { compact?: boolean }) {
  const { products, categories, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  const slides = offerSlides(offers, products, categories);
  const list = compact ? slides.reverse() : slides;
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // En pausa mientras se mira o usa el slide; "stopped" es la del botón.
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => false);
  const running = !still && !stopped && !held && list.length > 1;

  const go = (next: number) =>
    track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: still ? "auto" : "smooth" });

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      const box = track.current;
      if (box && !document.hidden) box.scrollTo({ left: ((index + 1) % list.length) * box.clientWidth, behavior: "smooth" });
    }, SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [running, index, list.length]);

  return (
    <section aria-label={compact ? "Más ofertas" : "Ofertas"} aria-roledescription="carrusel">
      {!compact && <h2 className="mb-2 text-lg font-semibold">Ofertas</h2>}
      <div ref={track} className={`${carousel} snap-mandatory gap-0 rounded-2xl shadow-card`}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          if (clientWidth) setIndex(Math.round(scrollLeft / clientWidth));
        }}>
        {list.map(({ offer, product }, i) => (
          <OfferBlock key={product.id} className={`w-full shrink-0 snap-start ${compact ? "h-32 md:h-44" : "h-64 md:h-90"}`}
            // Solo se animan el slide visible y sus vecinos.
            animate={Math.abs(i - index) <= 1}
            brand={compact ? undefined : <StoreMark />}
            slide={offerSlide(offer, product, priceOf(product), settings)}
            href={`/producto/${product.id}`}
            // A media altura no hay sitio para el botón: el bloque abre la ficha.
            onAdd={compact ? undefined : () => setQuantity(product.id, quantityOf(product.id) + 1)} />
        ))}
      </div>
      {list.length > 1 && (
        <div className="mt-1 flex items-center justify-center">
          {list.map(({ product }, i) => (
            <button key={product.id} type="button" aria-label={`Ir a la oferta ${i + 1}`} aria-current={index === i}
              className="group flex size-8 items-center justify-center" onClick={() => go(i)}>
              <span className="size-2 rounded-full bg-ink/25 group-aria-[current=true]:w-5 group-aria-[current=true]:bg-ink" />
            </button>
          ))}
          {!still && (
            <button type="button" className="ml-2 min-h-8 px-2 text-xs text-muted" onClick={() => setStopped(!stopped)}>
              {stopped ? "Reanudar" : "Pausar"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
