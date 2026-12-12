"use client";

import { useSearchParams } from "next/navigation";
import { CatalogView } from "@/components/store/CatalogView";
import { HomeFront } from "./HomeFront";

export function SearchOrHome() {
  const search = useSearchParams().get("q");
  return search ? <CatalogView search={search} /> : <HomeFront />;
}
