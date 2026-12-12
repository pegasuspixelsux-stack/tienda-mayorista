import { Suspense } from "react";
import { HomeFront } from "@/components/home/HomeFront";
import { SearchOrHome } from "@/components/home/SearchOrHome";

/** "/" muestra la portada; "/?q=" los resultados de búsqueda. */
export default function HomePage() {
  return (
    <Suspense fallback={<HomeFront />}>
      <SearchOrHome />
    </Suspense>
  );
}
