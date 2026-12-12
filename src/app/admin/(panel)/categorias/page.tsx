import { CategoriesView } from "@/components/admin/CategoriesView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <CategoriesView />;
}
