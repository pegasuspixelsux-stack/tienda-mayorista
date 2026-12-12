"use client";

/** Ventas, visitas y alertas, con reglas deterministas. */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ANALYTICS_DAYS, COVER_ALERT_DAYS, HABITUAL_MIN_ORDERS, inactiveWholesale, INACTIVE_AFTER_DAYS,
  lowStock, periodStart, replenishment, salesSummary, SLOW_WINDOW_DAYS, slowMovers, TARGET_WEEKS,
  timeSeries, type Grouping, type Period, type ProductSales,
} from "@/lib/analytics";
import { salesByProduct } from "@/lib/home";
import { tierName } from "@/lib/tiers";
import { formatMoney } from "@/lib/pricing";
import { PRICE_TIERS, type Cents } from "@/types";
import { useAdmin } from "./AdminProvider";
import { ColumnChart, ShareBars } from "./Charts";
import { useAnalyticsData } from "./useAnalyticsData";

type Choice = Period | "custom";
const PERIODS: [Choice, string][] = [["today", "Hoy"], ["7d", "7 días"], ["30d", "30 días"], ["month", "Mes"], ["custom", "Rango"]];
const GROUPS: [Grouping, string][] = [["day", "Por día"], ["week", "Por semana"], ["month", "Por mes"]];
/** yyyy-mm-dd → inicio de ese día en hora local. */
const dayStart = (value: string) => (value ? new Date(`${value}T00:00:00`).getTime() : undefined);
const TOP = 5;

export function InsightsView() {
  const { products, categories, users, costs, settings } = useAdmin();
  const [period, setPeriod] = useState<Choice>("30d");
  const [range, setRange] = useState({ from: "", to: "" });
  const [grouping, setGrouping] = useState<Grouping>("day");
  const custom = period === "custom";
  const { now, orders, orderCosts, loading, failed } = useAnalyticsData(custom ? dayStart(range.from) : undefined);

  if (failed) return <p role="alert" className="text-danger">No se pudo cargar la analítica. Recarga la página.</p>;
  if (loading) return <p className="text-muted">Cargando analítica…</p>;

  const money = (value: Cents) => formatMoney(value, settings);
  const since = custom ? (dayStart(range.from) ?? 0) : periodStart(period, now);
  const end = custom && range.to ? new Date(`${range.to}T23:59:59.999`).getTime() : Infinity;
  const summary = salesSummary(orders.filter((o) => o.createdAt >= since && o.createdAt <= end), orderCosts, costs);
  const series = timeSeries(orders, grouping, now).map((bucket) => ({
    label: new Intl.DateTimeFormat(settings.locale, grouping === "month" ? { month: "short" } : { day: "numeric", month: "short" }).format(bucket.start),
    value: bucket.value,
  }));
  // Visitas y unidades son acumuladas: no dependen del período elegido.
  const history = salesByProduct(orders);
  const seen = products
    .map((p) => ({ product: p, views: p.viewsCount ?? 0, units: p.salesCount ?? history.get(p.id) ?? 0 }))
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);
  const byCategory = categories.map((category) => {
    const own = new Set(products.filter((p) => p.categoryId === category.id).map((p) => p.id));
    return {
      label: category.name,
      sales: summary.products.reduce((sum, r) => sum + (own.has(r.productId) ? r.revenue : 0), 0),
      views: products.reduce((sum, p) => sum + (own.has(p.id) ? (p.viewsCount ?? 0) : 0), 0),
    };
  });
  const byUnits = [...summary.products].sort((a, b) => b.units - a.units).slice(0, TOP);
  const byRevenue = [...summary.products].sort((a, b) => b.revenue - a.revenue).slice(0, TOP);
  const stock = lowStock(products);
  const inactive = inactiveWholesale(users, orders, now);
  const restock = replenishment(products, orders, now);
  const slow = slowMovers(products, orders, now).slice(0, TOP);

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Inteligencia</h1>
        <div role="group" aria-label="Período" className="flex rounded-full bg-surface p-1">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}
              className="min-h-9 rounded-full px-3 text-sm font-medium aria-pressed:bg-canvas aria-pressed:shadow-card">
              {label}
            </button>
          ))}
        </div>
      </div>
      {custom && (
        <div className="flex flex-wrap gap-2 text-sm">
          {(["from", "to"] as const).map((key) => (
            <label key={key} className="flex items-center gap-1">{key === "from" ? "Desde" : "Hasta"}
              <input type="date" className="field" value={range[key]} onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
            </label>
          ))}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <Stat label="Facturación" value={money(summary.sales)} hint="Sin envío ni cancelados" />
        <Stat label="Pedidos" value={String(summary.orders)} />
        <Stat label="Ticket promedio" value={money(summary.averageTicket)} />
        <Stat label="Unidades vendidas" value={String(summary.units)} />
        <Stat label="Ahorro mayorista otorgado" value={money(summary.savings)} />
        <Stat label="Margen estimado" value={summary.marginPercent === null ? "Sin costos" : money(summary.margin)}
          hint={summary.marginPercent === null ? undefined
            : `${summary.marginPercent}%${summary.uncostedSales > 0 ? ` · ${money(summary.uncostedSales)} sin costo` : ""}`} />
      </dl>

      <Card title="Evolución de ventas" note="Siempre hasta hoy, sin importar el período elegido arriba.">
        <div role="group" aria-label="Agrupar ventas" className="mb-2 flex gap-2">
          {GROUPS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={grouping === value} onClick={() => setGrouping(value)}
              className="chip aria-pressed:bg-ink aria-pressed:text-white">{label}</button>
          ))}
        </div>
        <ColumnChart data={series} format={money} title="Evolución de ventas" />
      </Card>

      <div className="grid items-start gap-2.5 md:grid-cols-2">
        <Card title="Ingresos por segmento">
          <ShareBars format={money} empty="Sin ventas en este período." rows={[
            { label: "Mayorista", value: summary.bySegment.wholesale },
            { label: "Minorista", value: summary.bySegment.retail },
          ]} />
        </Card>
        <Card title="Ingresos por nivel de precio">
          <ShareBars format={money} empty="Sin ventas en este período." rows={PRICE_TIERS.map((t) => ({ label: `N${t} · ${tierName(settings, t)}`, value: summary.byTier[t] }))} />
        </Card>
        <Card title="Ventas por categoría">
          <ShareBars format={money} empty="Sin ventas en este período." rows={byCategory.map((c) => ({ label: c.label, value: c.sales }))} />
        </Card>
        <Card title="Visitas por categoría" note="Acumuladas.">
          <ShareBars format={String} empty="Aún no hay visitas registradas." rows={byCategory.map((c) => ({ label: c.label, value: c.views }))} />
        </Card>
        <Card title="Más vendidos por unidades">
          <Ranking rows={byUnits} detail={(r) => `${r.units} u.`} />
        </Card>
        <Card title="Más vendidos por ingresos">
          <Ranking rows={byRevenue} detail={(r) => money(r.revenue)} />
        </Card>
      </div>

      <Card title="Más visitados vs. más vendidos" note="Acumulado. «Revisar»: mucha visita y menos de 1 unidad vendida cada 10 visitas.">
        {seen.length === 0 ? <p className="text-sm text-muted">Aún no hay visitas registradas.</p> : (
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs text-muted">
              <tr><th className="text-left font-normal">Producto</th><th className="text-right font-normal">Visitas</th><th className="text-right font-normal">Unidades</th><th className="text-right font-normal">Señal</th></tr>
            </thead>
            <tbody>
              {seen.map((r) => (
                <tr key={r.product.id} className="border-t border-hairline">
                  <td className="py-1.5 pr-2">{r.product.name}</td>
                  <td className="text-right">{r.views}</td>
                  <td className="text-right">{r.units}</td>
                  <td className="text-right font-medium text-warning">{r.views >= 20 && r.units * 10 < r.views ? "Revisar" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <h2 className="text-xl font-semibold">Alertas</h2>
      <div className="grid items-start gap-2.5 md:grid-cols-2">
        <Card title={`Stock bajo (${stock.length})`}>
          <List empty="Todo el stock está por encima del mínimo." rows={stock.map((p) => ({
            key: p.id, href: `/admin/productos/${p.id}`, title: p.name,
            detail: `Quedan ${p.stock} · mínimo ${p.minStock}`, urgent: p.stock === 0,
          }))} />
        </Card>
        <Card title={`Reposición sugerida (${restock.length})`}
          note={`Duran menos de ${COVER_ALERT_DAYS} días al ritmo de las últimas 4 semanas. Se sugiere cubrir ${TARGET_WEEKS} semanas.`}>
          <List empty="Nada se agota pronto." rows={restock.map((r) => ({
            key: r.product.id, href: `/admin/productos/${r.product.id}`, title: r.product.name,
            detail: `${r.weekly} u./semana · alcanza ${r.daysLeft} días · pedir ${r.suggested}`, urgent: r.daysLeft < 7,
          }))} />
        </Card>
        <Card title={`Mayoristas sin pedir (${inactive.length})`}
          note={`Con ${HABITUAL_MIN_ORDERS} o más pedidos en ${ANALYTICS_DAYS} días y más de ${INACTIVE_AFTER_DAYS} días sin ordenar.`}>
          <List empty="Los clientes habituales están al día." rows={inactive.map((r) => ({
            key: r.user.id, title: r.user.businessName || r.user.displayName,
            detail: `${r.days} días sin pedir · ${r.orders} pedidos`,
            href: r.user.phone ? `https://wa.me/${r.user.phone.replace(/\D/g, "")}` : "/admin/clientes",
            action: r.user.phone ? "WhatsApp" : undefined,
          }))} />
        </Card>
        <Card title="Baja rotación" note={`Menos unidades vendidas en ${SLOW_WINDOW_DAYS} días, con stock disponible.`}>
          <List empty="Sin productos para revisar." rows={slow.map((r) => ({
            key: r.product.id, href: `/admin/productos/${r.product.id}`, title: r.product.name,
            detail: `${r.units} vendidas · ${r.product.stock} en stock`,
          }))} />
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-card border border-hairline p-3 shadow-card">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
      {hint && <dd className="text-xs text-muted tabular-nums">{hint}</dd>}
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-card border border-hairline p-4 shadow-card">
      <h3 className="font-semibold">{title}</h3>
      {note && <p className="text-xs text-muted">{note}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Ranking({ rows, detail }: { rows: ProductSales[]; detail: (r: ProductSales) => string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Sin ventas en este período.</p>;
  return (
    <ol className="space-y-1">
      {rows.map((row, i) => (
        <li key={row.productId} className="flex items-baseline gap-2 text-sm">
          <span className="w-4 text-muted tabular-nums">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{row.name}</span>
          <span className="font-medium tabular-nums">{detail(row)}</span>
        </li>
      ))}
    </ol>
  );
}

interface Row {
  key: string;
  title: string;
  detail: string;
  href: string;
  urgent?: boolean;
  action?: string;
}

function List({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="max-h-72 overflow-y-auto">
      {rows.map((row) => {
        const content = (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{row.title}</span>
              <span className={`block text-xs tabular-nums ${row.urgent ? "text-danger" : "text-muted"}`}>{row.detail}</span>
            </span>
            {row.action && <span className="shrink-0 text-sm font-medium text-accent">{row.action}</span>}
          </>
        );
        const style = "flex min-h-12 items-center gap-3 border-b border-hairline py-1";
        return (
          <li key={row.key}>
            {row.href.startsWith("http") ? (
              <a href={row.href} target="_blank" rel="noreferrer" className={style}>{content}</a>
            ) : (
              <Link href={row.href} className={style}>{content}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
