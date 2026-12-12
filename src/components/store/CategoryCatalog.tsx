"use client";

import { useParams } from "next/navigation";
import { CatalogView } from "./CatalogView";

export function CategoryCatalog() {
  return <CatalogView categorySlug={useParams<{ slug: string }>().slug} />;
}
