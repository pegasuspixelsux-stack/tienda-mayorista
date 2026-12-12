"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { LockIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { authErrorMessage, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, NOT_ADMIN, signInAdmin } from "@/lib/session";
import { homeFor, isActiveStaff } from "@/lib/permissions";
import { useSessionKnown } from "./AdminGuard";

export function AdminLogin() {
  const { user, isDemo } = useStore();
  const known = useSessionKnown();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const staff = known && isActiveStaff(user) ? user : null;
  const home = staff && homeFor(staff.role);

  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);

  // Next conserva la página oculta: no dejar la contraseña escrita.
  useLayoutEffect(() => {
    const element = form.current;
    return () => {
      element?.reset();
      setError("");
    };
  }, []);

  async function enter(email: string, password: string) {
    setError("");
    setBusy(true);
    try {
      await signInAdmin(email, password);
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void enter(String(data.get("email")).trim(), String(data.get("password")));
  }

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <div className="text-center">
        <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-surface"><LockIcon size={28} /></span>
        <h1 className="mt-3 text-2xl font-semibold">Administración</h1>
        <p className="text-sm text-muted">Acceso solo para el personal del comercio.</p>
      </div>

      {known && user && !staff && (
        <p role="alert" className="mt-4 rounded-xl bg-surface p-3 text-sm">
          <span className="font-semibold text-danger">{NOT_ADMIN}</span> Tu sesión de tienda ({user.displayName}) sigue abierta.
        </p>
      )}

      <form ref={form} onSubmit={submit} className="mt-4 space-y-3">
        <label className="block text-sm font-medium">
          Correo
          <input name="email" type="email" autoComplete="username" required className="field mt-1 w-full" />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input name="password" type="password" autoComplete="current-password" required className="field mt-1 w-full" />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy || !known} className="btn-primary w-full">{busy ? "Un momento…" : "Entrar al panel"}</button>
      </form>

      {isDemo && (
        <div className="mt-4 rounded-xl bg-surface p-3 text-xs text-muted">
          <p>Modo demostración: {DEMO_ADMIN_EMAIL}, deposito@demo.example o catalogo@demo.example · {DEMO_PASSWORD}</p>
          <button type="button" disabled={busy || !known} className="btn-secondary mt-2 w-full bg-canvas"
            onClick={() => void enter(DEMO_ADMIN_EMAIL, DEMO_PASSWORD)}>
            Entrar con la cuenta de demostración
          </button>
        </div>
      )}
      {!isDemo && process.env.NODE_ENV !== "production" && (
        <p className="mt-4 rounded-xl bg-surface p-3 text-xs text-muted">
          Primer administrador: crea una cuenta con correo en la tienda y ejecuta
          <code className="block">npx tsx scripts/set-admin.ts correo@ejemplo.com</code>
        </p>
      )}

      <p className="mt-4 text-center">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-accent">Volver a la tienda</Link>
      </p>
    </main>
  );
}
