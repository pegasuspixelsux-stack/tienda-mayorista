import { TeamView } from "@/components/admin/TeamView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <TeamView />;
}
