"use client";

/** Ofertas dentro de la cuadrícula: en móvil, un carrusel 2:1; en escritorio, tres en un banner. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { gradientCss, offerSlides } from "@/lib/offers";
import { OfferBlock } from "./OfferBlock";
import { offerSlide } from "./offerSlide";
import { StoreMark } from "./StoreMark";
import { carousel } from "./shared";

const SECONDS = 6;
const REDUCED = "(prefers-reduced-motion: reduce)";
const DESKTOP = "(min-width: 64rem)";

function useMedia(value: string) {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(value);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(value).matches,
    () => false,
  );
}

export function OfferBlocks() {
  const { products, categories, offers, priceOf, settings, quantityOf, setQuantity } = useStore();
  // En orden inverso: primero las que el hero anterior no mostraba.
  const list = offerSlides(offers, products, categories).reverse();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // En pausa mientras se mira o usa el slide; "stopped" es la del botón.
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const still = useMedia(REDUCED);
  const desktop = useMedia(DESKTOP);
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

  const block = ({ offer, product }: (typeof list)[number], className: string, animate: boolean, bare = false) => (
    <OfferBlock key={product.id} className={className} animate={animate}
      brand={desktop ? <StoreMark /> : undefined}
      slide={{ ...offerSlide(offer, product, priceOf(product), settings), bare }}
      href={`/producto/${product.id}`}
      // A media altura no hay sitio para el botón: el bloque abre la ficha.
      onAdd={!desktop ? undefined : () => setQuantity(product.id, quantityOf(product.id) + 1)} />
  );

  if (desktop) {
    return (
      <section aria-label="Más ofertas" className="grid grid-cols-3 gap-5 rounded-3xl p-5 shadow-card"
        style={{ background: gradientCss("top-right", "cobalt") }}>
        {list.slice(0, 3).map((slide) => block(slide, "h-56 rounded-2xl", true, true))}
      </section>
    );
  }

  return (
    <section aria-label="Más ofertas" aria-roledescription="carrusel">
      <div ref={track} className={`${carousel} snap-mandatory gap-0 rounded-2xl shadow-card`}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          if (clientWidth) setIndex(Math.round(scrollLeft / clientWidth));
        }}>
        {/* Solo se animan el slide visible y sus vecinos. */}
        {list.map((slide, i) => block(slide, "aspect-[2/1] w-full shrink-0 snap-start", Math.abs(i - index) <= 1))}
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
