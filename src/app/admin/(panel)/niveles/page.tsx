import { LevelsView } from "@/components/admin/LevelsView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <LevelsView />;
}
