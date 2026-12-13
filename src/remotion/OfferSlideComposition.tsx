/** Un bloque de oferta animado. Se compone al tamaño real en píxeles. */
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { gradientCss, OFFER_TONES } from "../lib/offers";
import type { OfferCorner, OfferTone } from "../types";

export const OFFER_FPS = 30;
export const OFFER_FRAMES = 240;

export type OfferSlideProps = {
  badge: string;
  title: string;
  subtitle: string;
  price: string;
  /** Precio sin oferta, tachado; vacío si no hay descuento. */
  listPrice: string;
  imageUrl: string;
  /** La imagen es un PNG sin fondo. */
  cutout: boolean;
  corner: OfferCorner;
  tone: OfferTone;
  /** Sin fondo y con texto blanco, para ponerlo sobre el banner azul. */
  bare?: boolean;
};

export function OfferSlideComposition(props: OfferSlideProps) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const ink = props.bare ? "#ffffff" : OFFER_TONES[props.tone].ink;
  // En un bloque angosto y alto, la foto va arriba y el texto abajo.
  const tall = height > width;
  // En un bloque bajo caben menos líneas, con letra proporcionalmente mayor.
  const short = height < 200;
  // Bajo y con logo y "+" en las esquinas: el texto baja y la foto deja sitio al botón.
  const low = short && !!props.bare;
  const unit = Math.min(width / (width >= 600 ? 24 : 18), height / (short ? 8 : 12));
  // Salida corta al final para que el reinicio no salte.
  const leaving = interpolate(frame, [durationInFrames - 10, durationInFrames - 1], [1, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const enter = (step: number) => {
    const progress = spring({ frame: frame - step * 5, fps, config: { damping: 200 } });
    return { opacity: progress * leaving, transform: `translateY(${interpolate(progress, [0, 1], [unit, 0])}px)` };
  };
  const float = Math.sin((frame / durationInFrames) * Math.PI * 6) * unit * 0.3;
  const pop = spring({ frame: frame - 6, fps, config: { damping: 18 } });

  return (
    <AbsoluteFill style={{ background: props.bare ? "transparent" : gradientCss(props.corner, props.tone), color: ink }}>
      <div style={{ position: "absolute", top: tall ? "52%" : low ? 40 : short ? 0 : 44, bottom: 0, left: 0, width: tall ? "100%" : low ? "55%" : "60%", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: tall ? "flex-end" : "center", alignItems: "flex-start", gap: unit * 0.35, padding: tall ? unit : `0 0 0 ${unit}px` }}>
        {props.badge && (
          <span style={{ ...enter(0), fontSize: unit * 0.62, fontWeight: 700, letterSpacing: "0.06em", background: ink, color: ink === "#ffffff" ? "#1d1d1f" : "#ffffff", borderRadius: 999, padding: `${unit * 0.2}px ${unit * 0.6}px` }}>
            {props.badge}
          </span>
        )}
        <div style={{ ...enter(1), fontSize: unit * (low ? 0.95 : 1.35), fontWeight: 700, lineHeight: 1.18, letterSpacing: "-0.02em", display: "-webkit-box", WebkitLineClamp: low ? 2 : short ? 1 : tall ? 2 : 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {props.title}
        </div>
        {props.subtitle && !short && <div style={{ ...enter(2), fontSize: unit * 0.75, lineHeight: 1.3, ...(tall && { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }) }}>{props.subtitle}</div>}
        <div style={{ ...enter(3), display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: unit * 0.4, fontVariantNumeric: "tabular-nums" }}>
          <span style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.4, letterSpacing: "-0.025em" }}>{props.price}</span>
          {props.listPrice && <s style={{ fontSize: 12, opacity: 0.8 }}>{props.listPrice}</s>}
        </div>
      </div>
      {props.imageUrl && (
        <div style={{ position: "absolute", top: short ? "8%" : 64, bottom: tall ? "48%" : "8%", right: tall ? "10%" : low ? 64 : unit * 0.6, width: tall ? "80%" : low ? "27%" : "36%", display: "flex", alignItems: "center", justifyContent: "center", opacity: leaving * Math.min(1, pop), transform: `translateY(${float}px) scale(${interpolate(pop, [0, 1], [0.85, 1])})` }}>
          <Img
            src={props.imageUrl}
            style={props.cutout
              ? { width: "100%", height: "100%", objectFit: "contain", filter: "drop-shadow(0 14px 18px rgb(0 0 0 / 0.35))" }
              : { maxWidth: "100%", maxHeight: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: unit, boxShadow: "0 14px 30px rgb(0 0 0 / 0.3)" }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
}
