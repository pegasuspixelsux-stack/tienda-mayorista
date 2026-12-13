"use client";

/** Aprobar o rechazar solicitudes mayoristas. */
import { useState, type FormEvent } from "react";
import { parseCustomer } from "@/lib/customer-request";
import { PIN_PATTERN } from "@/lib/pin-policy";
import { tierName } from "@/lib/tiers";
import { PRICE_TIERS } from "@/types";
import type { WholesaleRequest } from "@/lib/wholesale-request";
import { useAdmin } from "./AdminProvider";

const randomPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");

interface Approved {
  name: string;
  phone: string;
  pin: string;
  tier: number;
}

export function RequestsInbox() {
  const { requests, requestsFailed, settings } = useAdmin();
  const [approved, setApproved] = useState<Approved[]>([]);
  const message = (a: Approved) =>
    `Hola ${a.name}, ya activamos tu cuenta mayorista en ${settings.businessName}. Ingresá con tu teléfono y el PIN: ${a.pin}\n${window.location.origin}/acceso`;

  return (
    <div className="space-y-3">
      {approved.map((a) => (
        <div key={a.phone} role="status" className="rounded-card bg-surface p-4 text-sm">
          <p className="font-semibold">{a.name}: cuenta activa, Nivel {a.tier}, PIN <span className="tabular-nums">{a.pin}</span></p>
          <p className="text-muted">El PIN no se vuelve a mostrar: envíalo ahora.</p>
          <a className="btn-primary mt-2" target="_blank" rel="noreferrer"
            href={`https://wa.me/${a.phone.replace(/\D/g, "")}?text=${encodeURIComponent(message(a))}`}>
            Enviar Acceso por WhatsApp
          </a>
        </div>
      ))}
      {requestsFailed && <p role="alert" className="text-sm text-danger">No se pudieron cargar las solicitudes.</p>}
      {requests.length === 0 && <p className="rounded-card border border-hairline p-6 text-center text-muted">Sin solicitudes pendientes.</p>}
      {requests.map((request) => (
        <RequestCard key={request.phone} request={request} onApproved={(a) => setApproved((list) => [a, ...list])} />
      ))}
    </div>
  );
}

function RequestCard({ request, onApproved }: { request: WholesaleRequest; onApproved: (a: Approved) => void }) {
  const { saveCustomer, resolveRequest, settings } = useAdmin();
  const [pin, setPin] = useState(randomPin);
  const [tier, setTier] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function approve(event: FormEvent) {
    event.preventDefault();
    const input = PIN_PATTERN.test(pin) && parseCustomer({
      displayName: request.contactName,
      businessName: request.businessName,
      phone: request.phone,
      address: request.address,
      taxId: request.taxId,
      priceTier: tier,
      status: "active",
      pin,
    });
    if (!input) return setError("El PIN debe tener 4 dígitos.");
    setBusy(true);
    setError("");
    try {
      await saveCustomer(input);
      onApproved({ name: request.contactName, phone: request.phone, pin, tier });
      await resolveRequest(request.phone, "approved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo aprobar.");
      setBusy(false);
    }
  }

  async function reject() {
    if (!confirm(`¿Archivar la solicitud de ${request.businessName}?`)) return;
    setBusy(true);
    await resolveRequest(request.phone, "rejected").catch((cause: Error) => {
      setError(cause.message);
      setBusy(false);
    });
  }

  return (
    <form onSubmit={approve} className="space-y-2 rounded-card border border-hairline p-4 text-sm">
      <p className="text-base font-semibold">{request.businessName}</p>
      <p className="text-muted">
        {request.contactName} · <span className="tabular-nums">{request.phone}</span> · {request.address}
      </p>
      {request.taxId && <p>RUT / datos fiscales: {request.taxId} (al aprobar podrá comprar sin impuesto)</p>}
      {request.notes && <p>{request.notes}</p>}
      <p className="text-xs text-muted">{new Intl.DateTimeFormat(settings.locale, { dateStyle: "medium" }).format(request.createdAt)}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="font-medium">Nivel de precio
          <select value={tier} onChange={(e) => setTier(Number(e.target.value))} className="field mt-1 block">
            {PRICE_TIERS.map((t) => <option key={t} value={t}>{t} · {tierName(settings, t)}</option>)}
          </select>
        </label>
        <label className="font-medium">PIN
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" className="field mt-1 block w-24 tabular-nums" />
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Un momento…" : "Aprobar y Crear Cuenta"}</button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => void reject()}>Rechazar / Archivar</button>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </form>
  );
}
