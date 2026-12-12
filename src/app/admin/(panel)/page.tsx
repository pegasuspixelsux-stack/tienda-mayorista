import { OrdersList } from "@/components/admin/OrdersList";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <OrdersList />;
}
