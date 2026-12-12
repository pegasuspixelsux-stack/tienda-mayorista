/** Gráficas SVG de una sola serie, sin dependencias. El valor siempre está escrito. */

export interface Point {
  label: string;
  value: number;
}

/** Columnas en el tiempo, con la escala indicada y tabla equivalente. */
export function ColumnChart({ data, format, title }: { data: Point[]; format: (v: number) => string; title: string }) {
  const max = Math.max(...data.map((d) => d.value));
  if (max <= 0) return <p className="text-sm text-muted">Sin ventas en este período.</p>;
  const step = 100 / data.length;
  // Con muchas columnas solo se rotulan algunas, siempre incluida la última.
  const every = Math.ceil(data.length / 7);

  return (
    <figure>
      <p className="text-right text-xs text-muted tabular-nums">Máximo {format(max)}</p>
      <svg role="img" aria-label={title} width="100%" height="180" className="overflow-visible">
        <line x1="0" x2="100%" y1="4" y2="4" className="stroke-hairline" />
        <line x1="0" x2="100%" y1="160" y2="160" className="stroke-hairline" />
        {data.map((d, i) => {
          const height = (d.value / max) * 156;
          return (
            <g key={d.label} className="group">
              <rect x={`${i * step}%`} y="0" width={`${step}%`} height="160" fill="transparent" />
              <rect x={`${i * step + step * 0.15}%`} y={160 - height} width={`${step * 0.7}%`} height={height} rx="3"
                className="fill-accent group-hover:opacity-70" />
              <title>{`${d.label}: ${format(d.value)}`}</title>
              {(data.length - 1 - i) % every === 0 && (
                <text x={`${i * step + step / 2}%`} y="176" textAnchor="middle" className="fill-muted text-[10px]">{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="text-sm">
        <summary className="min-h-9 cursor-pointer content-center text-accent">Ver tabla</summary>
        <table className="w-full tabular-nums">
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-b border-hairline">
                <th scope="row" className="py-1 text-left font-normal">{d.label}</th>
                <td className="text-right">{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Participación de cada categoría sobre el total. */
export function ShareBars({ rows, format, empty }: { rows: Point[]; format: (v: number) => string; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (total === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              {format(row.value)} <span className="text-muted">· {Math.round((row.value / total) * 100)}%</span>
            </span>
          </div>
          <svg aria-hidden width="100%" height="8" className="mt-1 block">
            <rect width={`${(row.value / max) * 100}%`} height="8" rx="3" className="fill-accent" />
          </svg>
        </li>
      ))}
    </ul>
  );
}
