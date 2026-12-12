"use client";

/** Player de Remotion sin controles, ajustado al tamaño de su contenedor. */
import { Player } from "@remotion/player";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OFFER_FPS, OFFER_FRAMES, OfferSlideComposition, type OfferSlideProps } from "@/remotion/OfferSlideComposition";

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export default function OfferPlayer(props: OfferSlideProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => false);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      // Una página oculta mide cero: se conserva el último tamaño.
      if (width && height) setSize({ width, height });
    });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {size && (
        <Player
          key={String(still)}
          component={OfferSlideComposition}
          inputProps={props}
          durationInFrames={OFFER_FRAMES}
          fps={OFFER_FPS}
          compositionWidth={size.width}
          compositionHeight={size.height}
          style={{ width: "100%", height: "100%" }}
          autoPlay={!still}
          initialFrame={still ? 90 : 0}
          loop
          controls={false}
          clickToPlay={false}
        />
      )}
    </div>
  );
}
