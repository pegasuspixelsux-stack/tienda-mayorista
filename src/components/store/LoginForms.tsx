"use client";

/** Acceso mayorista con PIN y solicitud de cuenta. No hay registro público. */
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { CheckIcon } from "@/components/Icons";
import { isFirebaseConfigured } from "@/lib/firebase";
import { normalizePhone } from "@/lib/phone";
import { authErrorMessage, DEMO_PIN, signInWithPin } from "@/lib/session";
import { readStored, writeStored } from "@/lib/storage";
import { DEMO_REQUESTS_KEY, NO_REQUESTS, parseWholesaleRequest } from "@/lib/wholesale-request";
import { useStore } from "./StoreProvider";

type Tab = "pin" | "request";

export function LoginForms() {
  const { isDemo } = useStore();
  const router = useRouter();
  const wanted = useSearchParams().get("tab") === "solicitar" ? "request" : "pin";
  const [tab, setTab] = useState<Tab>(wanted);
  const [seen, setSeen] = useState(wanted);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // Un enlace a la otra pestaña, ya estando en la página, debe cambiarla.
  if (seen !== wanted) {
    setSeen(wanted);
    setTab(wanted);
  }

  // Next conserva la página oculta: no dejar el PIN escrito.
  useLayoutEffect(() => () => {
    form.current?.reset();
    setError("");
    setSent(false);
  }, []);

  function change(next: Tab) {
    setTab(next);
    setError("");
    setSent(false);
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
        router.push("/");
      } else {
        await sendRequest(data);
        setSent(true);
      }
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold">Acceso mayorista</h1>
      <p className="mt-1 text-sm text-muted">Para comprar al por menor no necesitas cuenta.</p>
      <div role="group" aria-label="Forma de acceso" className="mt-4 flex rounded-full bg-surface p-1">
        {([["pin", "Ya tengo cuenta"], ["request", "Solicitar cuenta"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={tab === value} onClick={() => change(value)}
            className="min-h-11 flex-1 rounded-full px-2 text-sm font-medium aria-pressed:bg-canvas aria-pressed:shadow-card">
            {label}
          </button>
        ))}
      </div>

      {sent ? (
        <div role="status" className="mt-4 rounded-card bg-surface p-5 text-center">
          <CheckIcon size={40} className="mx-auto text-success" />
          <p className="mt-2 font-semibold">Solicitud enviada</p>
          <p className="mt-1 text-sm text-muted">El comercio la revisará y te enviará tu PIN.</p>
        </div>
      ) : (
        <form key={tab} ref={form} onSubmit={submit} className="mt-4 space-y-3">
          {tab === "request" && (
            <>
              <Field label="Nombre del comercio o razón social" name="businessName" autoComplete="organization" required />
              <Field label="Nombre de contacto" name="contactName" autoComplete="name" required />
            </>
          )}
          <Field label="Teléfono / WhatsApp" name="phone" type="tel" autoComplete="tel" required />
          {tab === "pin" ? (
            <Field label="PIN de 4 dígitos" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="off" required />
          ) : (
            <>
              <Field label="Dirección / Localidad" name="address" autoComplete="street-address" required />
              <Field label="Rubro o volumen estimado" name="activity" required />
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

async function sendRequest(data: Record<string, string>) {
  const input = parseWholesaleRequest(data);
  if (!input) throw new Error("Completa todos los campos con un teléfono válido.");
  if (!isFirebaseConfigured) {
    const list = readStored(DEMO_REQUESTS_KEY, NO_REQUESTS).filter((r) => r.phone !== input.phone);
    writeStored(DEMO_REQUESTS_KEY, [...list, { ...input, status: "pending", createdAt: Date.now() }]);
    return;
  }
  const response = await fetch("/api/wholesale-requests", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "No se pudo enviar.");
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input {...props} maxLength={props.maxLength ?? 200} className="field mt-1 w-full" />
    </label>
  );
}
