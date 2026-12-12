import { Suspense } from "react";
import { NewProduct } from "@/components/admin/ProductForm";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <NewProduct />
    </Suspense>
  );
}
