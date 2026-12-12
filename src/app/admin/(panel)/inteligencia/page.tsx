import { InsightsView } from "@/components/admin/InsightsView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <InsightsView />;
}
