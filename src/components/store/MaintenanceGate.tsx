"use client";

import type { ReactNode } from "react";
import { isActiveStaff } from "@/lib/permissions";
import { useStore } from "./StoreProvider";

/** En mantenimiento los clientes ven el aviso; el personal sigue navegando. */
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { settings, user } = useStore();
  if (!settings.maintenance) return children;
  if (isActiveStaff(user)) {
    return (
      <>
        <p className="mb-3 rounded-xl bg-surface p-2 text-center text-sm font-medium text-warning">Modo mantenimiento activo: los clientes no ven la tienda.</p>
        {children}
      </>
    );
  }
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold">Volvemos pronto</h1>
      <p className="mt-2 text-muted">{settings.businessName} está en mantenimiento y no recibe pedidos por ahora.</p>
    </div>
  );
}
