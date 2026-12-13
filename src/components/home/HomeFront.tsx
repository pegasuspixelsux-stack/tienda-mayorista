"use client";

/** Portada: filtros, hero, accesos directos, módulos curados y catálogo completo. */
import Link from "next/link";
import { ProductGrid } from "@/components/store/CatalogView";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts } from "@/lib/home";
import { offerCategoryProducts, OFFERS_SLUG } from "@/lib/offers";
import { CategoryPills, type HomeFilter } from "./CategoryPills";
import { DealStrip } from "./DealStrip";
import { Departments } from "./Departments";
import { QuickCards } from "./QuickCards";
import { OfferBlocks } from "./OfferBlocks";
import { HomeSkeleton } from "./shared";

export function HomeFront({ view }: { view?: string | null }) {
  const { status, products, categories, priceOf } = useStore();

  if (status === "loading") return <HomeSkeleton />;
  if (status === "error") {
    return <p role="alert" className="py-10 text-center text-danger">No se pudo cargar el catálogo. Recarga la página.</p>;
  }

  const filter: HomeFilter =
    view === OFFERS_SLUG ? "offers" : categories.some((c) => c.id === view) ? view! : "all";
  const offered = offerCategoryProducts(products, categories);

  function choose(next: HomeFilter) {
    const query = next === "all" ? "" : `?ver=${next === "offers" ? "ofertas" : next}`;
    window.history.replaceState(null, "", `/${query}`);
    window.scrollTo({ top: 0 });
  }

  const filtered = filter === "offers" ? (offered.length ? offered : bestDiscounts(products, priceOf)) : products.filter((p) => p.categoryId === filter);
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
          <OfferBlocks />
          <QuickCards onFilter={choose} />
          <DealStrip />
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
    </div>
  );
}
