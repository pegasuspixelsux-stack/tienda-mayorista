"use client";

/** Bloque clicable: abre la ficha; el botón agrega al carrito. */
import dynamic from "next/dynamic";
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
}: {
  slide: OfferSlideProps;
  href?: string;
  onAdd?: () => void;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}
      style={{ background: gradientCss(slide.corner, slide.tone) }}>
      <OfferPlayer {...slide} />
      {href && <Link href={href} className="absolute inset-0 -outline-offset-4" aria-label={`${slide.title}, ${slide.price}`} />}
      {onAdd && (
        <button type="button" onClick={onAdd} aria-label={`Agregar ${slide.title} al carrito`}
          className={`absolute flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-sm font-semibold text-ink shadow-card active:scale-[0.97] ${
            slide.split ? "bottom-3 left-1/2 -translate-x-1/2" : "right-3 bottom-3"}`}>
          <PlusIcon size={18} />Agregar
        </button>
      )}
    </div>
  );
}
