import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForms } from "@/components/store/LoginForms";

export const metadata: Metadata = { title: "Acceso mayorista" };

export default function LoginPage() {
  // La pestaña viene en la dirección (?tab=solicitar).
  return (
    <Suspense>
      <LoginForms />
    </Suspense>
  );
}
