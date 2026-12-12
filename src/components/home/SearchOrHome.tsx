"use client";

import { useSearchParams } from "next/navigation";
import { CatalogView } from "@/components/store/CatalogView";
import { HomeFront } from "./HomeFront";

export function SearchOrHome() {
  const params = useSearchParams();
  const search = params.get("q");
  return search ? <CatalogView search={search} /> : <HomeFront view={params.get("ver")} />;
}
