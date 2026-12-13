"use client";

/** Bloque clicable: abre la ficha; el botón agrega al carrito. */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { PlusIcon } from "@/components/Icons";
import { gradientCss } from "@/lib/offers";
import type { OfferSlideProps } from "@/remotion/OfferSlideComposition";

const OfferPlayer = dynamic(() => import("./OfferPlayer"), { ssr: false });

export function OfferBlock({
  slide,
  href,
  onAdd,
  className = "",
  animate = true,
  brand,
}: {
  slide: OfferSlideProps;
  href?: string;
  onAdd?: () => void;
  className?: string;
  /** false: solo el fondo, sin cargar el reproductor. */
  animate?: boolean;
  /** Marca de la tienda, arriba a la izquierda. */
  brand?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "300px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}
      style={slide.bare ? undefined : { background: gradientCss(slide.corner, slide.tone) }}>
      {animate && near && <OfferPlayer {...slide} />}
      {href && <Link href={href} className="absolute inset-0 -outline-offset-4" aria-label={`${slide.title}, ${slide.price}`} />}
      {brand && <div className="pointer-events-none absolute top-3 left-3">{brand}</div>}
      {onAdd && (
        <button type="button" onClick={onAdd} aria-label={`Agregar ${slide.title} al carrito`}
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-white text-ink shadow-card active:scale-[0.97]">
          <PlusIcon size={22} />
        </button>
      )}
    </div>
  );
}
