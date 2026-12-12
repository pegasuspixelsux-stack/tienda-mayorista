"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ProductImage } from "@/components/store/ProductImage";
import { useStore } from "@/components/store/StoreProvider";
import { carousel } from "./shared";

export function HeroCarousel({ onOffers, onScan }: { onOffers: () => void; onScan: () => void }) {
  const { user, products } = useStore();
  const pictured = products.filter((p) => p.imageUrls.length > 0);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const wholesale = user?.role === "wholesale";
  const cta = "btn-secondary mt-3 self-start bg-white text-ink";

  const slides: { title: string; text: string; tone: string; action: ReactNode }[] = [
    {
      title: "Reposición mayorista",
      text: wholesale ? "Repite tu último surtido en un toque." : "Entra con teléfono y PIN y compra a tu nivel.",
      tone: "bg-linear-to-br from-[#157f3b] to-[#08401f] text-white",
      action: <Link href={wholesale ? "/cuenta" : "/acceso"} className={cta}>{wholesale ? "Pedir de nuevo" : "Acceso con PIN"}</Link>,
    },
    {
      title: "Ofertas de la temporada",
      text: "Descuentos calculados según tu nivel de precio.",
      tone: "bg-linear-to-br from-[#c4202b] to-[#6e0d17] text-white",
      action: <button type="button" className={cta} onClick={onOffers}>Ver ofertas</button>,
    },
    {
      title: "Pide escaneando",
      text: "Apunta al código de barras y va directo al carrito.",
      tone: "bg-linear-to-br from-[#1565c0] to-[#072f66] text-white",
      action: <button type="button" className={cta} onClick={onScan}>Escanear</button>,
    },
  ];

  const go = (next: number) => track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: "smooth" });

  return (
    <section aria-label="Promociones" aria-roledescription="carrusel" className="relative">
      <div ref={track} className={`${carousel} snap-mandatory gap-0 rounded-2xl`}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map((slide, i) => (
          <div key={slide.title} className={`flex aspect-[16/9] w-full shrink-0 snap-start items-center gap-3 px-5 pb-8 md:aspect-auto md:h-[340px] md:px-12 ${slide.tone}`}>
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="text-2xl leading-tight font-semibold md:text-4xl">{slide.title}</h2>
              <p className="mt-1 max-w-sm text-sm md:text-base">{slide.text}</p>
              {slide.action}
            </div>
            {/* Cada diapositiva muestra tres productos distintos del catálogo. */}
            <div aria-hidden="true" className="flex shrink-0 gap-2 md:gap-4">
              {pictured.slice(i * 3, i * 3 + 3).map((product, n) => (
                <ProductImage key={product.id} product={product} size={400}
                  className={`w-24 shadow-card md:w-44 ${n > 0 ? "hidden sm:flex" : ""} ${n === 2 ? "sm:hidden lg:flex" : ""}`} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {/* Paginación por encima de las tarjetas superpuestas. */}
      <div className="absolute inset-x-0 bottom-9 flex justify-center">
        {slides.map((slide, i) => (
          <button key={slide.title} type="button" aria-label={`Ir a ${slide.title}`} aria-current={index === i}
            className="group flex h-6 w-6 items-center justify-center" onClick={() => go(i)}>
            <span className="size-1.5 rounded-full bg-white/60 group-aria-[current=true]:w-4 group-aria-[current=true]:bg-white" />
          </button>
        ))}
      </div>
    </section>
  );
}
