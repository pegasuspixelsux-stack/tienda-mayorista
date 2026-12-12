import { Suspense } from "react";
import { ProductsList } from "@/components/admin/ProductsList";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <ProductsList />
    </Suspense>
  );
}
