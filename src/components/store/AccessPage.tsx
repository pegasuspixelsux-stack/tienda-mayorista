"use client";

import { useRouter } from "next/navigation";
import { AccessForms } from "./AccessForms";
import type { AccessTab } from "./StoreProvider";

export function AccessPage({ initialTab }: { initialTab: AccessTab }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold">Acceso mayorista</h1>
      <p className="mt-1 mb-4 text-sm text-muted">Para comprar al por menor no necesitas cuenta.</p>
      <AccessForms initialTab={initialTab} onSignedIn={() => router.push("/")} />
    </div>
  );
}
