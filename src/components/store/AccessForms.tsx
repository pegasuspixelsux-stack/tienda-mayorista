"use client";

/** Ingreso mayorista con PIN y solicitud de cuenta. No hay registro público. */
import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { CheckIcon } from "@/components/Icons";
import { isFirebaseConfigured } from "@/lib/firebase";
import { normalizePhone } from "@/lib/phone";
import { authErrorMessage, DEMO_PIN, signInWithPin } from "@/lib/session";
import { readStored, writeStored } from "@/lib/storage";
import { DEMO_REQUESTS_KEY, NO_REQUESTS, parseWholesaleRequest, type WholesaleRequestInput } from "@/lib/wholesale-request";
import { useStore, type AccessTab } from "./StoreProvider";

export function AccessForms({ initialTab, onSignedIn }: { initialTab: AccessTab; onSignedIn: () => void }) {
  const { isDemo, settings } = useStore();
  const [tab, setTab] = useState<AccessTab>(initialTab);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<WholesaleRequestInput | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const business = settings.phone.replace(/\D/g, "");

  // Next conserva la página oculta: no dejar el PIN escrito.
  useLayoutEffect(() => () => {
    form.current?.reset();
    setError("");
    setSent(null);
  }, []);

  function change(next: AccessTab) {
    setTab(next);
    setError("");
    setSent(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setError("");
    setBusy(true);
    try {
      if (tab === "pin") {
        const phone = normalizePhone(data.phone ?? "");
        if (!phone) throw new Error("Escribe un teléfono válido.");
        await signInWithPin(phone, data.pin);
        form.current?.reset();
        onSignedIn();
      } else {
        setSent(await sendRequest(data));
      }
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div role="group" aria-label="Acceso mayorista" className="flex rounded-full bg-surface p-1">
        {([["pin", "Ingresar a mi cuenta"], ["request", "Solicitar cuenta"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={tab === value} onClick={() => change(value)}
            className="min-h-11 flex-1 rounded-full px-2 text-sm font-medium aria-pressed:bg-canvas aria-pressed:shadow-card">
            {label}
          </button>
        ))}
      </div>

      {sent ? (
        <div role="status" className="mt-4 rounded-card bg-surface p-5 text-center">
          <CheckIcon size={40} className="mx-auto text-success" />
          <p className="mt-2 font-semibold">Solicitud recibida</p>
          <p className="mt-1 text-sm text-muted">Revisaremos tus datos y te enviaremos tu acceso mayorista por WhatsApp a la brevedad.</p>
          {business && (
            <a className="btn-primary mt-3" target="_blank" rel="noreferrer"
              href={`https://wa.me/${business}?text=${encodeURIComponent(`Hola, envié una solicitud de cuenta mayorista: ${sent.businessName} (${sent.contactName}).`)}`}>
              Avisar por WhatsApp
            </a>
          )}
        </div>
      ) : (
        <form key={tab} ref={form} onSubmit={submit} className="mt-4 space-y-3">
          {tab === "request" && (
            <>
              <Field label="Nombre del Comercio / Empresa" name="businessName" autoComplete="organization" required />
              <Field label="Nombre de Contacto" name="contactName" autoComplete="name" required />
            </>
          )}
          <Field label="Teléfono / WhatsApp" name="phone" type="tel" autoComplete="tel" required />
          {tab === "pin" ? (
            <Field label="PIN de 4 dígitos" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="off" required />
          ) : (
            <>
              <Field label="Dirección / Zona de entrega" name="address" autoComplete="street-address" required />
              <Field label="RUT / Datos fiscales (opcional)" name="taxId" maxLength={40} />
              <label className="block text-sm font-medium">
                Mensaje o volumen estimado de compra (opcional)
                <textarea name="notes" rows={2} maxLength={500} className="field mt-1 w-full py-2" />
              </label>
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Un momento…" : tab === "pin" ? "Entrar" : "Enviar solicitud"}
          </button>
        </form>
      )}

      {isDemo && tab === "pin" && (
        <p className="mt-4 rounded-xl bg-surface p-3 text-xs text-muted">
          Demostración: teléfono 555 010 0021 (nivel 2) a 555 010 0024 (nivel 5), PIN {DEMO_PIN}.
        </p>
      )}
    </div>
  );
}

async function sendRequest(data: Record<string, string>): Promise<WholesaleRequestInput> {
  const input = parseWholesaleRequest(data);
  if (!input) throw new Error("Completa los campos obligatorios con un teléfono válido.");
  if (!isFirebaseConfigured) {
    const list = readStored(DEMO_REQUESTS_KEY, NO_REQUESTS).filter((r) => r.phone !== input.phone);
    writeStored(DEMO_REQUESTS_KEY, [...list, { ...input, status: "pending", createdAt: Date.now() }]);
    return input;
  }
  const response = await fetch("/api/wholesale-requests", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "No se pudo enviar.");
  return input;
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input {...props} maxLength={props.maxLength ?? 200} className="field mt-1 w-full" />
    </label>
  );
}
