"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CloseIcon, PlusIcon } from "@/components/Icons";
import { parseMoney } from "@/lib/csv";
import { parseCustomer, PAYMENT_TERMS_LABELS } from "@/lib/customer-request";
import { normalizePhone } from "@/lib/phone";
import { formatMoney } from "@/lib/pricing";
import { tierName } from "@/lib/tiers";
import { PRICE_TIERS, type CustomerType, type UserProfile } from "@/types";
import { useAdmin } from "./AdminProvider";

export function CustomersView() {
  const { users, settings } = useAdmin();
  const [role, setRole] = useState<CustomerType>("wholesale");
  const [text, setText] = useState("");
  // null = cerrado; "new" = alta.
  const [editing, setEditing] = useState<UserProfile | "new" | null>(null);
  const query = text.trim().toLowerCase();
  const visible = users
    .filter((u) => u.role === role)
    .filter((u) => !query || `${u.displayName} ${u.businessName ?? ""} ${u.phone ?? ""} ${u.email ?? ""}`.toLowerCase().includes(query))
    .sort((a, b) => (a.businessName ?? a.displayName).localeCompare(b.businessName ?? b.displayName, "es"));
  const date = new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Clientes Mayoristas</h1>
        <button type="button" className="btn-primary" onClick={() => setEditing("new")}><PlusIcon size={18} />Nuevo mayorista</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["wholesale", "retail"] as const).map((value) => (
          <button key={value} type="button" aria-pressed={role === value} className="chip aria-pressed:bg-ink aria-pressed:text-white" onClick={() => setRole(value)}>
            {value === "wholesale" ? "Mayoristas" : "Minoristas por aprobar"}
          </button>
        ))}
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nombre, teléfono o correo" aria-label="Buscar clientes" className="field min-w-0 flex-1" />
      </div>
      <ul className="overflow-hidden rounded-card border border-hairline">
        {role === "retail" && visible.length > 0 && (
          <li className="border-b border-hairline bg-surface px-4 py-2 text-xs text-muted">Abre una cuenta y cambia el tipo a Mayorista para aprobarla.</li>
        )}
        {visible.map((user) => (
          <li key={user.id} className="border-b border-hairline last:border-0">
            <button type="button" className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setEditing(user)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{user.businessName ?? user.displayName}</span>
                <span className="block truncate text-xs text-muted tabular-nums">
                  {[user.businessName && user.displayName, user.phone ?? user.email].filter(Boolean).join(" · ")}
                </span>
                <span className="block text-xs text-muted tabular-nums">
                  {user.lastOrderAt ? `Último pedido ${date.format(user.lastOrderAt)}` : "Sin pedidos"}
                </span>
              </span>
              <span className="text-right text-xs">
                <span className="rounded-md bg-ink px-1.5 py-0.5 font-semibold text-white">Nivel {user.priceTier}</span>
                <span className={`mt-1 block font-medium ${user.status === "active" ? "text-success" : "text-danger"}`}>
                  {user.status === "active" ? "Activo" : "Suspendido"}
                </span>
                {user.creditLimit > 0 && <span className="block text-muted tabular-nums">{formatMoney(user.creditLimit, settings)}</span>}
              </span>
            </button>
          </li>
        ))}
        {visible.length === 0 && <li className="p-6 text-center text-muted">Sin clientes.</li>}
      </ul>
      {editing && <CustomerDialog user={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CustomerDialog({ user, onClose }: { user?: UserProfile; onClose: () => void }) {
  const { saveCustomer, settings, orders } = useAdmin();
  const own = user ? orders.filter((o) => o.customerId === user.id && o.status !== "cancelled") : [];
  const dialog = useRef<HTMLDialogElement>(null);
  const [role, setRole] = useState<CustomerType>(user?.role === "retail" ? "retail" : "wholesale");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setError("");

    const phone = value("phone") ? normalizePhone(value("phone")) : "";
    if (phone === null) return setError("Teléfono no válido.");
    const creditLimit = value("creditLimit") ? parseMoney(value("creditLimit")) : 0;
    if (creditLimit === null) return setError("Límite de crédito no válido.");
    const pin = value("pin");
    if (pin && !/^\d{4}$/.test(pin)) return setError("El PIN debe tener 4 dígitos.");

    const input = parseCustomer({
      id: user?.id,
      displayName: value("displayName"),
      businessName: value("businessName"),
      phone,
      email: value("email"),
      address: value("address"),
      role,
      priceTier: Number(value("priceTier")),
      paymentTerms: value("paymentTerms"),
      creditLimit,
      status: value("status"),
      pin,
    });
    if (!input) {
      return setError(role === "wholesale" ? "Un mayorista necesita nombre, teléfono y, al darlo de alta, PIN. Revisa también el correo." : "Revisa los datos.");
    }

    setBusy(true);
    try {
      await saveCustomer(input);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={user ? "Editar cliente" : "Nuevo mayorista"}
      className="sheet m-auto max-h-[90dvh] w-[min(30rem,calc(100%-1.5rem))] rounded-card bg-canvas p-4 text-ink shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{user ? "Editar cliente" : "Nuevo mayorista"}</h2>
        <button type="button" className="btn-icon" aria-label="Cerrar" onClick={onClose}><CloseIcon /></button>
      </div>
      <form onSubmit={submit} className="mt-2 space-y-3 text-sm font-medium">
        {user && (
          <label className="block">Tipo
            <select className="field mt-1 w-full" value={role} onChange={(e) => setRole(e.target.value as CustomerType)}>
              <option value="retail">Minorista</option>
              <option value="wholesale">Mayorista</option>
            </select>
          </label>
        )}
        <label className="block">Nombre de contacto<input name="displayName" required defaultValue={user?.displayName} className="field mt-1 w-full" /></label>
        <label className="block">Negocio<input name="businessName" defaultValue={user?.businessName} className="field mt-1 w-full" /></label>
        <label className="block">Teléfono<input name="phone" type="tel" required={role === "wholesale"} defaultValue={user?.phone} className="field mt-1 w-full" /></label>
        <label className="block">Correo (opcional)<input name="email" type="email" defaultValue={user?.email} className="field mt-1 w-full" /></label>
        <label className="block">Dirección<input name="address" defaultValue={user?.address} className="field mt-1 w-full" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">Nivel de precio
            <select name="priceTier" defaultValue={user?.priceTier ?? 2} className="field mt-1 w-full">
              {PRICE_TIERS.map((t) => <option key={t} value={t}>{t} · {tierName(settings, t)}</option>)}
            </select>
          </label>
          <label className="block">Estado
            <select name="status" defaultValue={user?.status ?? "active"} className="field mt-1 w-full">
              <option value="active">Activo</option>
              <option value="suspended">Suspendido</option>
            </select>
          </label>
          <label className="block">Condición de pago
            <select name="paymentTerms" defaultValue={user?.paymentTerms ?? "prepaid"} className="field mt-1 w-full">
              {Object.entries(PAYMENT_TERMS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">Límite de crédito
            <input name="creditLimit" inputMode="decimal" defaultValue={user ? (user.creditLimit / 100).toFixed(2) : ""} className="field mt-1 w-full" />
          </label>
        </div>
        {role === "wholesale" && (
          <label className="block">{user ? "Nuevo PIN (vacío = no cambiar)" : "PIN de 4 dígitos"}
            <input name="pin" inputMode="numeric" maxLength={4} autoComplete="off" className="field mt-1 w-full tabular-nums" />
            {user && <span className="text-xs font-normal text-muted">Cambiar el PIN también desbloquea la cuenta.</span>}
          </label>
        )}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button>
      </form>
      {user && (
        <section aria-label="Historial de pedidos" className="mt-4 border-t border-hairline pt-3 text-sm">
          <h3 className="font-semibold tabular-nums">
            {own.length} pedidos · {formatMoney(own.reduce((sum, o) => sum + o.totals.total, 0), settings)} acumulados
          </h3>
          <ul className="max-h-40 overflow-y-auto tabular-nums">
            {own.map((order) => (
              <li key={order.id} className="flex justify-between gap-2 border-b border-hairline py-1">
                <span>{order.number} · {new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" }).format(order.createdAt)}</span>
                <span>{formatMoney(order.totals.total, settings)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </dialog>
  );
}
