import { Suspense } from "react";
import { CsvImport } from "@/components/admin/CsvImport";

// El panel depende de la sesión del navegador.
export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <CsvImport />
    </Suspense>
  );
}
