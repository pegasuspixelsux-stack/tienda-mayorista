"use client";

/**
 * Sin sesión de administración no se renderiza nada del panel: se envía a
 * /admin/login. Es una barrera de interfaz; los datos los protegen las reglas
 * de Firestore y requireAdmin en el backend.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { canAccess, homeFor, isActiveStaff } from "@/lib/permissions";

const noSubscription = () => () => {};

/** true cuando ya se conoce la sesión en el navegador. */
export function useSessionKnown() {
  const { sessionReady } = useStore();
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  return mounted && sessionReady;
}

export function AdminGuard({ children }: { children: ReactNode }) {
  const { user } = useStore();
  const known = useSessionKnown();
  const router = useRouter();
  const path = usePathname();
  const staff = known && isActiveStaff(user) ? user : null;
  const allowed = !!staff && canAccess(staff.role, path);
  const target = !known || allowed ? null : staff ? homeFor(staff.role) : "/admin/login";

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (!allowed) return <p className="p-10 text-center text-muted">Comprobando acceso…</p>;
  return children;
}
