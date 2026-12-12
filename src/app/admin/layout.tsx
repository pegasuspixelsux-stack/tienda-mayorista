import type { Metadata } from "next";
import { Suspense } from "react";
import { StoreProvider } from "@/components/store/StoreProvider";

export const metadata: Metadata = { title: "Administración", robots: { index: false } };

// El panel depende de la sesión del navegador.
export const instant = false;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Suspense>{children}</Suspense>
    </StoreProvider>
  );
}
