"use client";

/** Portada: filtros, hero, accesos directos, módulos curados y catálogo completo. */
import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { ProductGrid } from "@/components/store/CatalogView";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts } from "@/lib/home";
import { BestSellers } from "./BestSellers";
import { CategoryPills, type HomeFilter } from "./CategoryPills";
import { DealStrip } from "./DealStrip";
import { Departments } from "./Departments";
import { ExpressScan, type ScanState } from "./ExpressScan";
import { HeroCarousel } from "./HeroCarousel";
import { QuickCards } from "./QuickCards";
import { HomeSkeleton } from "./shared";

export function HomeFront({ view }: { view?: string | null }) {
  const { status, products, categories, priceOf } = useStore();
  const [scan, setScan] = useState<ScanState>({ open: false });
  // Next conserva la página al navegar: el aviso y la cámara no deben volver.
  useLayoutEffect(() => () => setScan({ open: false }), []);

  if (status === "loading") return <HomeSkeleton />;
  if (status === "error") {
    return <p role="alert" className="py-10 text-center text-danger">No se pudo cargar el catálogo. Recarga la página.</p>;
  }

  const filter: HomeFilter =
    view === "ofertas" ? "offers" : categories.some((c) => c.id === view) ? view! : "all";

  function choose(next: HomeFilter) {
    const query = next === "all" ? "" : `?ver=${next === "offers" ? "ofertas" : next}`;
    window.history.replaceState(null, "", `/${query}`);
    window.scrollTo({ top: 0 });
  }
  const openScanner = () => setScan({ open: true });

  const filtered = filter === "offers" ? bestDiscounts(products, priceOf) : products.filter((p) => p.categoryId === filter);
  const title = filter === "offers" ? "Ofertas" : (categories.find((c) => c.id === filter)?.name ?? "");

  return (
    <div className="relative isolate space-y-4">
      {/* Degradado amarillo a todo el ancho; border-image no genera desplazamiento lateral. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-40 -z-10 !mt-0 h-[660px]"
        style={{ borderImage: "linear-gradient(to bottom, #ffd93d, rgb(255 217 61 / 0)) fill 0 // 0 100vw" }} />
      <h1 className="sr-only">Inicio</h1>
      <CategoryPills value={filter} onChange={choose} />

      {filter === "all" ? (
        <>
          <div>
            <HeroCarousel onOffers={() => choose("offers")} onScan={openScanner} />
            <QuickCards onFilter={choose} onScan={openScanner} />
          </div>
          <DealStrip />
          <BestSellers />
          <Departments />
          <ProductGrid title="Descubre más productos" products={products} />
        </>
      ) : (
        <>
          <ProductGrid title={title} products={filtered} />
          {filtered.length === 0 && (
            <div className="py-8 text-center">
              <p className="text-muted">{filter === "offers" ? "Con tu nivel actual no hay ofertas activas." : "Aún no hay productos aquí."}</p>
              {filter === "offers" && <Link href="/acceso" className="btn-primary mt-3">Acceso Mayorista con PIN</Link>}
            </div>
          )}
        </>
      )}

      <ExpressScan state={scan} onChange={setScan} />
    </div>
  );
}
