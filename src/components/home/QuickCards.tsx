"use client";

/** Tarjetas de acceso directo montadas sobre el hero. */
import Link from "next/link";
import type { ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts, reorderProducts } from "@/lib/home";
import { priceProduct } from "@/lib/pricing";
import { carousel, Skeleton, Thumbs } from "./shared";

export function QuickCards({ onFilter }: { onFilter: (id: string) => void }) {
  const { user, sessionReady, orders, products, categories, settings, priceOf } = useStore();

  const again = user ? reorderProducts(products, orders, user.favoriteProductIds).slice(0, 4) : [];
  const own = bestDiscounts(products, priceOf);
  // Sin descuento propio se muestran los de mayor rebaja mayorista, a tu precio actual.
  const volume = own.length > 0 ? own : bestDiscounts(products, (p) => priceProduct(p, 5, settings));
  // Las dos categorías con más surtido.
  const [first, second] = categories
    .filter((c) => c.active)
    .map((category) => ({ category, items: products.filter((p) => p.categoryId === category.id) }))
    .sort((x, y) => y.items.length - x.items.length);
  // Sin historial ni favoritos la tarjeta muestra surtido, no un hueco.
  const pictured = products.filter((p) => p.imageUrls.length > 0);
  const suggested = (pictured.length ? pictured : products).slice(-4);

  return (
    <div className={`${carousel} -mx-4 scroll-px-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-4`}>
      <Card title={again.length ? "Pedir de nuevo" : "Recomendados"}
        footer={<Link href={user ? "/cuenta" : "/acceso"} className="text-accent">{user ? "Ver mi cuenta →" : "Entrar →"}</Link>}>
        {!sessionReady ? <Skeleton className="h-40" /> : <Thumbs products={again.length ? again : suggested} quickAdd={again.length > 0} />}
      </Card>
      <Card title="Ofertas por volumen"
        footer={own.length > 0
          ? <button type="button" className="text-accent" onClick={() => onFilter("offers")}>Ver todas →</button>
          : <Link href="/acceso" className="text-accent">Desbloquear con PIN →</Link>}>
        <Thumbs products={volume} />
      </Card>
      {[first, second].map((entry) => entry && (
        <Card key={entry.category.id} title={entry.category.name}
          footer={<button type="button" className="text-accent" onClick={() => onFilter(entry.category.id)}>Ver categoría →</button>}>
          <Thumbs products={entry.items} />
        </Card>
      ))}
    </div>
  );
}

function Card({ title, footer, children }: { title: string; footer: ReactNode; children: ReactNode }) {
  return (
    <section className="flex w-[68%] max-w-72 shrink-0 snap-start flex-col gap-2 rounded-2xl border border-hairline bg-canvas p-3 shadow-card md:w-auto md:max-w-none">
      <h2 className="truncate text-base font-semibold">{title}</h2>
      <div className="flex-1">{children}</div>
      <div className="flex min-h-8 items-center text-sm font-medium">{footer}</div>
    </section>
  );
}
