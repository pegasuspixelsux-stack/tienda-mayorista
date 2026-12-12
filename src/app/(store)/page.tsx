import { Suspense } from "react";
import { CatalogView, SearchableCatalog } from "@/components/store/CatalogView";

export default function HomePage() {
  return (
    <Suspense fallback={<CatalogView />}>
      <SearchableCatalog />
    </Suspense>
  );
}
