import { redirect } from "next/navigation";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function AdminPage() {
  redirect("/admin/pedidos");
}
