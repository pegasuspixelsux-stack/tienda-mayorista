import { Suspense } from "react";
import { OrderDetail } from "@/components/admin/OrderDetail";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <OrderDetail />
    </Suspense>
  );
}
