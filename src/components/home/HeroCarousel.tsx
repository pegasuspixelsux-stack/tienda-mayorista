"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { carousel } from "./shared";

export function HeroCarousel({ onOffers, onScan }: { onOffers: () => void; onScan: () => void }) {
  const { user } = useStore();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const wholesale = user?.role === "wholesale";
  const cta = "btn-primary mt-3 self-start";

  const slides: { title: string; text: string; tone: string; action: ReactNode }[] = [
    {
      title: "Reposición mayorista",
      text: wholesale ? "Repite tu último surtido en un toque." : "Entra con teléfono y PIN y compra a tu nivel.",
      tone: "bg-ink text-white",
      action: <Link href={wholesale ? "/cuenta" : "/acceso"} className={cta}>{wholesale ? "Pedir de nuevo" : "Acceso con PIN"}</Link>,
    },
    {
      title: "Ofertas de la temporada",
      text: "Descuentos calculados según tu nivel de precio.",
      tone: "bg-surface text-ink",
      action: <button type="button" className={cta} onClick={onOffers}>Ver ofertas</button>,
    },
    {
      title: "Pide escaneando",
      text: "Apunta al código de barras y va directo al carrito.",
      tone: "bg-[#e8f1fb] text-ink",
      action: <button type="button" className={cta} onClick={onScan}>Escanear</button>,
    },
  ];

  const go = (next: number) => track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: "smooth" });

  return (
    <section aria-label="Promociones" aria-roledescription="carrusel" className="relative">
      <div ref={track} className={`${carousel} snap-mandatory gap-0 rounded-2xl`}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map((slide) => (
          <div key={slide.title} className={`flex aspect-[16/9] w-full shrink-0 snap-start flex-col justify-center px-5 pb-8 md:aspect-auto md:h-[340px] md:px-12 ${slide.tone}`}>
            <h2 className="text-2xl leading-tight font-semibold md:text-4xl">{slide.title}</h2>
            <p className="mt-1 max-w-sm text-sm opacity-80 md:text-base">{slide.text}</p>
            {slide.action}
          </div>
        ))}
      </div>
      {/* Paginación por encima de las tarjetas superpuestas. */}
      <div className="absolute inset-x-0 bottom-9 flex justify-center">
        {slides.map((slide, i) => (
          <button key={slide.title} type="button" aria-label={`Ir a ${slide.title}`} aria-current={index === i}
            className="group flex h-6 w-6 items-center justify-center" onClick={() => go(i)}>
            <span className="size-1.5 rounded-full bg-muted/50 group-aria-[current=true]:w-4 group-aria-[current=true]:bg-accent" />
          </button>
        ))}
      </div>
    </section>
  );
}
