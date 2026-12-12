import { Suspense } from "react";
import { EditProduct } from "@/components/admin/ProductForm";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <EditProduct />
    </Suspense>
  );
}
