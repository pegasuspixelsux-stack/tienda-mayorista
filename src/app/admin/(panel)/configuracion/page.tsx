import { SettingsView } from "@/components/admin/SettingsView";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return <SettingsView />;
}
