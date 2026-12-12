"use client";

/** Cuentas internas con acceso al panel. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CloseIcon, PlusIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";
import { isStaffRole, sectionsFor, STAFF_ROLE_LABELS } from "@/lib/permissions";
import { MIN_STAFF_PASSWORD, parseStaff } from "@/lib/staff";
import type { StaffRole, UserProfile } from "@/types";
import { useAdmin } from "./AdminProvider";

export function TeamView() {
  const { users, settings } = useAdmin();
  const [editing, setEditing] = useState<UserProfile | "new" | null>(null);
  const staff = users.filter((u) => isStaffRole(u.role)).sort((a, b) => a.displayName.localeCompare(b.displayName, "es"));
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Usuarios del Tablero</h1>
        <button type="button" className="btn-primary" onClick={() => setEditing("new")}><PlusIcon size={18} />Nuevo usuario</button>
      </div>
      <ul className="overflow-hidden rounded-card border border-hairline">
        {staff.map((user) => (
          <li key={user.id} className="border-b border-hairline last:border-0">
            <button type="button" className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setEditing(user)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{user.displayName}</span>
                <span className="block truncate text-xs text-muted">{user.email}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {user.lastLoginAt ? `Último acceso ${date.format(user.lastLoginAt)}` : "Sin accesos registrados"}
                </span>
              </span>
              <span className="text-right text-xs">
                <span className="rounded-md bg-surface px-1.5 py-0.5 font-semibold">{STAFF_ROLE_LABELS[user.role as StaffRole]}</span>
                <span className={`mt-1 block font-medium ${user.status === "active" ? "text-success" : "text-danger"}`}>
                  {user.status === "active" ? "Activo" : "Dado de baja"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing && <StaffDialog user={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StaffDialog({ user, onClose }: { user?: UserProfile; onClose: () => void }) {
  const { saveStaff } = useAdmin();
  const { isDemo } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const [role, setRole] = useState<StaffRole>((user?.role as StaffRole) ?? "picker");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = parseStaff({
      id: user?.id,
      displayName: data.get("displayName"),
      email: data.get("email"),
      role,
      status: data.get("status"),
      password: data.get("password") ?? undefined,
    });
    if (!input) return setError(`Revisa el nombre, el correo y la contraseña (mínimo ${MIN_STAFF_PASSWORD} caracteres).`);
    if (!isDemo && !user && !input.password) return setError("Asigna una contraseña.");
    setBusy(true);
    try {
      await saveStaff(input);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={user ? "Editar usuario" : "Nuevo usuario"}
      className="sheet m-auto max-h-[90dvh] w-[min(28rem,calc(100%-1.5rem))] rounded-card bg-canvas p-4 text-ink shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{user ? "Editar usuario" : "Nuevo usuario"}</h2>
        <button type="button" className="btn-icon" aria-label="Cerrar" onClick={onClose}><CloseIcon /></button>
      </div>
      <form onSubmit={submit} className="mt-2 space-y-3 text-sm font-medium">
        <label className="block">Nombre<input name="displayName" required defaultValue={user?.displayName} className="field mt-1 w-full" /></label>
        <label className="block">Correo<input name="email" type="email" required defaultValue={user?.email} className="field mt-1 w-full" /></label>
        {isDemo ? <p className="text-xs font-normal text-muted">En demostración todas las cuentas usan demo-1234.</p> : (
          <label className="block">{user ? "Nueva contraseña (vacía = no cambiar)" : "Contraseña"}
            <input name="password" type="password" autoComplete="new-password" minLength={MIN_STAFF_PASSWORD} className="field mt-1 w-full" />
          </label>
        )}
        <label className="block">Rol
          <select className="field mt-1 w-full" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {Object.entries(STAFF_ROLE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <span className="text-xs font-normal text-muted">Ve: {sectionsFor(role).map((s) => s.label).join(", ")}.</span>
        </label>
        <label className="block">Estado
          <select name="status" defaultValue={user?.status ?? "active"} className="field mt-1 w-full">
            <option value="active">Activo</option>
            <option value="suspended">Dado de baja</option>
          </select>
        </label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
      </form>
    </dialog>
  );
}
