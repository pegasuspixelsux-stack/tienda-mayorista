import { CustomersView } from "@/components/admin/CustomersView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <CustomersView />;
}
