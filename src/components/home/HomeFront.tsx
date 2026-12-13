"use client";

/** Portada: filtros, hero, accesos directos, módulos curados y catálogo completo. */
import Link from "next/link";
import { useLayoutEffect } from "react";
import { ProductGrid } from "@/components/store/CatalogView";
import { useStore } from "@/components/store/StoreProvider";
import { bestDiscounts } from "@/lib/home";
import { offerCategoryProducts, OFFERS_SLUG } from "@/lib/offers";
import { CategoryPills, type HomeFilter } from "./CategoryPills";
import { Departments } from "./Departments";
import { OfferBlocks } from "./OfferBlocks";
import { HomeSkeleton } from "./shared";
import { StoreHero } from "./StoreHero";

export function HomeFront({ view }: { view?: string | null }) {
  const { status, products, categories, priceOf } = useStore();

  // Ancho de portada. Next conserva las páginas ocultas, así que se marca y
  // desmarca al mostrarse y ocultarse en lugar de usar :has().
  useLayoutEffect(() => {
    document.documentElement.classList.add("portada");
    return () => document.documentElement.classList.remove("portada");
  }, []);

  const loading = status === "loading";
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
    <div className="relative isolate space-y-4 lg:space-y-12 lg:py-4">
      {/* Degradado celeste a todo el ancho; border-image no genera desplazamiento lateral. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-40 -z-10 !mt-0 h-[660px]"
        style={{ borderImage: "linear-gradient(to bottom, #b3dcff, rgb(179 220 255 / 0)) fill 0 // 0 100vw" }} />
      <h1 className="sr-only">Inicio</h1>
      <CategoryPills value={filter} onChange={choose} />

      {/* El hero es fijo: sale ya en el HTML, sin esperar al catálogo. */}
      {filter === "all" && !(loading && view) && <StoreHero />}

      {loading ? (
        <HomeSkeleton />
      ) : filter === "all" ? (
        <>
          <ProductGrid title="Todos" products={products} pageSize={12} insert={<OfferBlocks />} />
          <Departments />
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
