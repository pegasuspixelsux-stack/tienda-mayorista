/**
 * Código de barras EAN-13 en SVG (se puede usar en Server y Client Components).
 * La unidad del viewBox es un módulo: 95 de barras más las zonas de silencio.
 */

import { encodeEAN13, validateEAN13 } from "../lib/ean13";
import { PrintLabelButton } from "./PrintLabelButton";

const QUIET_LEFT = 11;
const QUIET_RIGHT = 7;
const WIDTH = QUIET_LEFT + 95 + QUIET_RIGHT;

export interface BarcodeEAN13Props {
  code: string;
  /** Alto de las barras en módulos (nominal: ~69). */
  height?: number;
  showDigits?: boolean;
  printable?: boolean;
  /** Nombre del producto, para lectores de pantalla. */
  label?: string;
  className?: string;
}

const isGuard = (i: number) => i < 3 || (i >= 45 && i < 50) || i >= 92;

/** Une módulos contiguos en un solo trazo para evitar ranuras al escalar. */
function barsPath(bits: string, height: number, guardHeight: number): string {
  let path = "";
  for (let start = 0; start < bits.length; start++) {
    if (bits[start] !== "1") continue;
    let end = start;
    while (bits[end + 1] === "1" && isGuard(end + 1) === isGuard(start)) end++;
    const width = end - start + 1;
    path += `M${QUIET_LEFT + start} 0h${width}v${isGuard(start) ? guardHeight : height}h-${width}z`;
    start = end;
  }
  return path;
}

export function BarcodeEAN13({
  code,
  height = 69,
  showDigits = true,
  printable = false,
  label,
  className,
}: BarcodeEAN13Props) {
  if (!validateEAN13(code)) {
    return <p className="text-sm text-danger">EAN-13 inválido: {code || "vacío"}</p>;
  }

  const guardHeight = showDigits ? height + 5 : height;
  const totalHeight = showDigits ? height + 11 : height;
  // Primer dígito fuera de las barras y dos grupos de seis bajo cada mitad.
  const digits = [...code].map((digit, i) => ({
    digit,
    x: i === 0 ? 5 : QUIET_LEFT + (i <= 6 ? 3 + (i - 1) * 7 : 50 + (i - 7) * 7) + 3.5,
  }));

  return (
    <div data-barcode-label className={className}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${WIDTH} ${totalHeight}`}
        width={WIDTH * 2}
        height={totalHeight * 2}
        role="img"
        aria-label={`Código de barras EAN-13 ${code}${label ? `, ${label}` : ""}`}
        className="h-auto max-w-full"
      >
        <rect width={WIDTH} height={totalHeight} fill="#fff" />
        <path d={barsPath(encodeEAN13(code), height, guardHeight)} fill="#000" shapeRendering="crispEdges" />
        {showDigits && (
          <g
            fill="#000"
            fontSize="9"
            textAnchor="middle"
            fontFamily="ui-monospace, monospace"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {digits.map(({ digit, x }, i) => (
              <text key={i} x={x} y={height + 9}>
                {digit}
              </text>
            ))}
          </g>
        )}
      </svg>
      {printable && <PrintLabelButton />}
    </div>
  );
}
