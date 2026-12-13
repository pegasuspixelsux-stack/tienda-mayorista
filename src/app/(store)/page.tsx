import type { Viewport } from "next";
import { Suspense } from "react";
import { HomeFront } from "@/components/home/HomeFront";
import { SearchOrHome } from "@/components/home/SearchOrHome";

/** La barra del navegador toma el color de arriba del degradado. */
export const viewport: Viewport = { themeColor: "#b8deff", viewportFit: "cover" };

/** "/" muestra la portada; "/?q=" los resultados de búsqueda. */
export default function HomePage() {
  return (
    <Suspense fallback={<HomeFront />}>
      <SearchOrHome />
    </Suspense>
  );
}
