"use client";

import type { ConfirmationResult } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { normalizePhone } from "@/lib/phone";
import {
  authErrorMessage, confirmPhoneCode, DEMO_PASSWORD, DEMO_PIN,
  register, sendPhoneCode, signInWithEmail, signInWithPin,
} from "@/lib/session";
import { useStore } from "./StoreProvider";

type Mode = "pin" | "email" | "register" | "sms";

export function LoginForms() {
  const { isDemo } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("pin");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const captcha = useRef<HTMLDivElement>(null);

  // Next conserva la página oculta: no dejar el PIN ni la contraseña escritos.
  useLayoutEffect(() => {
    const element = form.current;
    return () => {
      element?.reset();
      setError("");
      setConfirmation(null);
    };
  }, []);

  function change(next: Mode) {
    setMode(next);
    setError("");
    setConfirmation(null);
    form.current?.reset();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setError("");
    setBusy(true);
    try {
      if (mode === "email") await signInWithEmail(value("email"), value("password"));
      else if (mode === "register") await register(value("name"), value("email"), value("password"));
      else {
        const phone = normalizePhone(value("phone"));
        if (!phone) throw new Error("Escribe un teléfono válido.");
        if (mode === "pin") await signInWithPin(phone, value("pin"));
        else if (!confirmation) {
          setConfirmation(await sendPhoneCode(phone, captcha.current!));
          return;
        } else await confirmPhoneCode(confirmation, value("code"), value("name"));
      }
      router.push("/cuenta");
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const tabs: [Mode, string][] = [["pin", "Mayorista"], ["email", "Correo"], ["register", "Crear cuenta"]];
  // El SMS necesita Firebase real.
  if (!isDemo) tabs.push(["sms", "Teléfono"]);

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <div role="group" aria-label="Forma de acceso" className="mt-4 flex rounded-full bg-surface p-1">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => change(value)}
            className="min-h-11 flex-1 rounded-full px-1 text-sm font-medium aria-pressed:bg-canvas aria-pressed:shadow-card">
            {label}
          </button>
        ))}
      </div>

      <form ref={form} onSubmit={submit} className="mt-4 space-y-3">
        {(mode === "register" || mode === "sms") && (
          <Field label="Nombre" name="name" autoComplete="name" required={mode === "register"} />
        )}
        {(mode === "email" || mode === "register") && (
          <>
            <Field label="Correo" name="email" type="email" autoComplete="email" required />
            <Field label="Contraseña" name="password" type="password" minLength={6} required
              autoComplete={mode === "register" ? "new-password" : "current-password"} />
          </>
        )}
        {(mode === "pin" || mode === "sms") && <Field label="Teléfono" name="phone" type="tel" autoComplete="tel" required />}
        {mode === "pin" && (
          <Field label="PIN de 4 dígitos" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="off" required />
        )}
        {mode === "sms" && confirmation && (
          <Field label="Código recibido por SMS" name="code" inputMode="numeric" autoComplete="one-time-code" required />
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Un momento…" : mode === "register" ? "Crear cuenta" : mode === "sms" && !confirmation ? "Enviar código" : "Entrar"}
        </button>
        <div ref={captcha} />
      </form>

      {isDemo && (
        <p className="mt-4 rounded-xl bg-surface p-3 text-xs leading-relaxed text-muted">
          Demostración. Mayorista: teléfono 555 010 0021 (nivel 2) a 555 010 0024 (nivel 5), PIN {DEMO_PIN}.
          Minorista: cliente-ana@demo.example · Administración: admin@demo.example, contraseña {DEMO_PASSWORD}.
        </p>
      )}
    </div>
  );
}

function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input {...props} className="field mt-1 w-full" />
    </label>
  );
}
