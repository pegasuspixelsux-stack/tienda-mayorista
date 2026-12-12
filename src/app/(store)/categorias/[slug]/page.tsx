import { Suspense } from "react";
import { CategoryCatalog } from "@/components/store/CategoryCatalog";

export default function CategoryPage() {
  return (
    <Suspense>
      <CategoryCatalog />
    </Suspense>
  );
}
