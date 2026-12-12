"use client";

/** Tarjetas de acceso directo montadas sobre el hero. */
import Link from "next/link";
import type { ReactNode } from "react";
import { HeartIcon, ScanIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts, bestSellers, reorderProducts, topCategory } from "@/lib/home";
import { calculateTierPrice } from "@/lib/pricing";
import { carousel, Skeleton, Thumbs } from "./shared";

export function QuickCards({ onFilter, onScan }: { onFilter: (id: string) => void; onScan: () => void }) {
  const { user, sessionReady, orders, products, categories, settings, priceOf } = useStore();

  const again = user ? reorderProducts(products, orders, user.favoriteProductIds).slice(0, 4) : [];
  const own = bestDiscounts(products, priceOf);
  // Sin descuento propio se muestran los de mayor rebaja mayorista, a tu precio actual.
  const volume = own.length > 0 ? own : bestDiscounts(products, (p) => calculateTierPrice(p, 5, { settings, categories }));
  const category = topCategory(products, categories);
  const popular = category ? bestSellers(products, category.id) : [];

  return (
    <div className={`${carousel} relative z-10 -mx-4 -mt-8 scroll-px-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-4`}>
      <Card title={again.length ? "Pedir de nuevo" : "Mis favoritos"}
        footer={<Link href={user ? "/cuenta" : "/acceso"} className="text-accent">{user ? "Ver mi cuenta →" : "Entrar →"}</Link>}>
        {!sessionReady ? <Skeleton className="h-40" /> : again.length > 0 ? <Thumbs products={again} quickAdd /> : (
          <Empty icon={<HeartIcon size={32} />} text={user ? "Marca productos con el corazón para pedirlos aquí." : "Entra para repetir tus pedidos en un toque."} />
        )}
      </Card>
      <Card title="Ofertas por volumen"
        footer={own.length > 0
          ? <button type="button" className="text-accent" onClick={() => onFilter("offers")}>Ver todas →</button>
          : <Link href="/acceso" className="text-accent">Desbloquear con PIN →</Link>}>
        <Thumbs products={volume} />
      </Card>
      <Card title={category ? `Lo más pedido: ${category.name}` : "Categoría destacada"}
        footer={category && <button type="button" className="text-accent" onClick={() => onFilter(category.id)}>Ver categoría →</button>}>
        <Thumbs products={popular.length ? popular : products.filter((p) => p.categoryId === category?.id)} />
      </Card>
      <Card title="Pedido express" footer={<span className="text-muted">Depósito o tienda</span>}>
        <button type="button" onClick={onScan}
          className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl bg-surface font-semibold">
          <ScanIcon size={48} />
          Escanear EAN-13
        </button>
      </Card>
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

function Empty({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-xl bg-surface p-3 text-center text-sm text-muted">
      {icon}
      {text}
    </div>
  );
}
