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
  /** Panel angosto de escritorio: texto a la izquierda, foto a la derecha y botón centrado abajo. */
  split?: boolean;
};

export function OfferSlideComposition(props: OfferSlideProps) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { ink } = OFFER_TONES[props.tone];
  // En un panel angosto y alto, la foto va arriba y el texto abajo.
  const split = Boolean(props.split);
  const tall = !split && height > width * 0.95;
  const unit = split
    ? Math.min(width / 18, height / 13.5)
    : tall ? Math.min(width / 15, height / 22) : Math.min(width / (width >= 600 ? 24 : 18), height / 12);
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
    <AbsoluteFill style={{ background: gradientCss(props.corner, props.tone), color: ink }}>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: unit * 0.35,
        // Alto: deja libre la franja inferior para el botón.
        ...(split
          // Alineado arriba y con título de dos líneas fijas: todo queda a la misma altura.
          ? { top: 0, bottom: 64, left: 0, width: "60%", paddingLeft: 12, paddingTop: unit * 1.2, justifyContent: "flex-start" }
          : tall ? { top: "42%", bottom: 0, left: 0, width: "100%", paddingLeft: unit, paddingRight: unit, justifyContent: "flex-start" } : { top: 0, bottom: 0, left: 0, width: "60%", paddingLeft: unit, justifyContent: "center" }) }}>
        {props.badge && (
          <span style={{ ...enter(0), fontSize: Math.max(9, unit * 0.62), fontWeight: 700, letterSpacing: "0.06em", background: ink, color: ink === "#ffffff" ? "#1d1d1f" : "#ffffff", borderRadius: 999, padding: `${unit * 0.2}px ${unit * 0.6}px` }}>
            {props.badge}
          </span>
        )}
        <div style={{ ...enter(1), fontSize: unit * 1.35, fontWeight: 700, lineHeight: 1.18, letterSpacing: "-0.02em", display: "-webkit-box", WebkitLineClamp: tall || split ? 2 : 3, minHeight: split ? unit * 1.35 * 1.18 * 2 : undefined, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {props.title}
        </div>
        {props.subtitle && !split && <div style={{ ...enter(2), fontSize: unit * 0.75, lineHeight: 1.3 }}>{props.subtitle}</div>}
        <div style={{ ...enter(3), display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: unit * 0.4, fontVariantNumeric: "tabular-nums" }}>
          {/* En el panel de escritorio, presentación y precio comparten fila. */}
          {props.subtitle && split && <span style={{ fontSize: unit * 0.75 }}>{props.subtitle}</span>}
          <span style={{ fontSize: unit * 1.6, fontWeight: 800, letterSpacing: "-0.02em" }}>{props.price}</span>
          {props.listPrice && <s style={{ fontSize: unit * 0.8, opacity: 0.8 }}>{props.listPrice}</s>}
        </div>
      </div>
      {props.imageUrl && (
        <div style={{ position: "absolute", ...(split
          ? { top: "8%", bottom: 64, right: unit * 0.6, width: "36%" }
          : tall ? { top: "5%", height: "33%", left: unit, right: unit } : { top: "8%", bottom: "20%", right: unit * 0.6, width: "36%" }), display: "flex", alignItems: "center", justifyContent: "center", opacity: leaving * Math.min(1, pop), transform: `translateY(${float}px) scale(${interpolate(pop, [0, 1], [0.85, 1])})` }}>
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
