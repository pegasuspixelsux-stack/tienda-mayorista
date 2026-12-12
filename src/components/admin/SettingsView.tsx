"use client";

/** Datos del comercio, envíos, niveles de precio, pagos y WhatsApp. */
import Image from "next/image";
import { useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "@/components/store/StoreProvider";
import { storeImage } from "@/lib/images";
import { whatsappUrl } from "@/lib/orders-admin";
import { CURRENCIES, parseSettings, toSettingsForm, type SettingsForm } from "@/lib/settings";
import type { Order, PaymentMethod, StoreSettings } from "@/types";
import { authFetch, useAdmin } from "./AdminProvider";

const PAYMENTS: [PaymentMethod, string, string?][] = [
  ["transfer", "Transferencia"],
  ["cash_on_delivery", "Pago contra entrega"],
  ["card_on_delivery", "Tarjeta / POS en la entrega"],
  ["external_gateway", "Pasarela externa", "Solo se registra la elección: el cobro se hace por fuera, no hay integración."],
];
const message = (error: unknown) => (error instanceof Error ? error.message : "No se pudo guardar.");

type Notice = { ok: boolean; text: string } | null;

export function SettingsView() {
  const { status } = useStore();
  const { settings } = useAdmin();
  // Sin los ajustes reales se guardarían los de ejemplo encima.
  if (status !== "ready") return <p className="text-muted">Cargando ajustes…</p>;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Configuración</h1>
      <SettingsEditor initial={settings} />
    </div>
  );
}

function SettingsEditor({ initial }: { initial: StoreSettings }) {
  const { saveSettings, settings: current } = useAdmin();
  const [form, setForm] = useState<SettingsForm>(() => toSettingsForm(initial));
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { isDemo } = useStore();

  async function upload(field: "iconUrl" | "logoUrl", file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setNotice(null);
    try {
      const logo = field === "logoUrl";
      const url = await storeImage(file, logo ? "logo-tienda" : "icono-tienda", { isDemo, authFetch, logo });
      update({ [field]: url, ...(logo && { headerStyle: "logo" as const }) });
    } catch (error) {
      setNotice({ ok: false, text: message(error) });
    } finally {
      setUploading(false);
    }
  }

  function update(change: Partial<SettingsForm>) {
    setForm((current) => ({ ...current, ...change }));
    setNotice(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = parseSettings(form);
    if ("error" in result) return setNotice({ ok: false, text: result.error });
    setSaving(true);
    try {
      // Los niveles se editan en su propia sección: aquí se conservan los actuales.
      await saveSettings({
        ...result.settings,
        tierDiscounts: current.tierDiscounts,
        ...(current.tierNames && { tierNames: current.tierNames }),
      });
      setForm(toSettingsForm(result.settings));
      setNotice({ ok: true, text: "Ajustes guardados." });
    } catch (error) {
      setNotice({ ok: false, text: message(error) });
    } finally {
      setSaving(false);
    }
  }

  const preview = parseSettings(form);
  const sample = {
    customerName: "Abarrotes La Esquina", customerPhone: "+10000000000", number: "P-1001",
    totals: { total: 17387 }, status: "en_route",
  } as Order;
  const link = "settings" in preview ? whatsappUrl(sample, preview.settings) : null;
  const text = (key: "alertsPhone" | "siteTitle" | "businessName" | "phone" | "address" | "shippingFee" | "taxPercent" | "wholesaleMinimumOrder", label: string, mode?: "tel" | "decimal") => (
    <label className="block text-sm font-medium">
      {label}
      <input className="field mt-1 w-full tabular-nums" inputMode={mode} value={form[key]} onChange={(e) => update({ [key]: e.target.value })} />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <Group title="Estado de la tienda">
        <select className="field w-full" aria-label="Estado de la tienda" value={form.maintenance ? "maintenance" : "open"}
          onChange={(e) => update({ maintenance: e.target.value === "maintenance" })}>
          <option value="open">Abierta</option>
          <option value="maintenance">Modo mantenimiento</option>
        </select>
        <p className="text-xs text-muted">En mantenimiento los clientes no ven el catálogo ni pueden pedir.</p>
      </Group>
      <Group title="Datos del comercio">
        {text("businessName", "Nombre")}
        {text("siteTitle", "Título de la pestaña (vacío = el nombre)")}
        <ImageField label="Icono (cuadrado): pestaña y cabecera" url={form.iconUrl} busy={uploading}
          onPick={(file) => void upload("iconUrl", file)} onRemove={() => update({ iconUrl: "" })} />
        <ImageField label="Logo (horizontal)" url={form.logoUrl} busy={uploading}
          onPick={(file) => void upload("logoUrl", file)} onRemove={() => update({ logoUrl: "", headerStyle: "name" })} />
        <fieldset className="text-sm font-medium">
          <legend>La cabecera muestra</legend>
          {([["name", "Icono y título"], ["logo", "Logo"]] as const).map(([value, label]) => (
            <label key={value} className="mr-5 inline-flex min-h-11 items-center gap-2">
              <input type="radio" name="headerStyle" className="size-5 accent-accent" checked={form.headerStyle === value}
                disabled={value === "logo" && !form.logoUrl} onChange={() => update({ headerStyle: value })} />
              {label}
            </label>
          ))}
          <p className="text-xs font-normal text-muted">Sube las imágenes y después pulsa Guardar.</p>
        </fieldset>
        {text("phone", "Teléfono", "tel")}
        {text("address", "Dirección")}
        <label className="block text-sm font-medium">
          Moneda
          <select className="field mt-1 w-full" value={form.currency} onChange={(e) => update({ currency: e.target.value })}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.label}</option>)}
          </select>
        </label>
        <p className="text-xs text-muted">Cambiar la moneda no convierte los precios ya cargados.</p>
      </Group>

      <Group title="Textos de la página de ayuda">
        <label className="block text-sm font-medium">
          Horarios de entrega
          <textarea className="field mt-1 min-h-20 w-full py-2" maxLength={500} value={form.deliveryHours} onChange={(e) => update({ deliveryHours: e.target.value })} />
        </label>
        <label className="block text-sm font-medium">
          Condiciones de compra
          <textarea className="field mt-1 min-h-28 w-full py-2" maxLength={2000} value={form.purchaseTerms} onChange={(e) => update({ purchaseTerms: e.target.value })} />
        </label>
      </Group>

      <Group title="Envíos, impuesto y mínimos">
        {text("shippingFee", "Costo de envío (0 = gratis; el retiro en local no paga)", "decimal")}
        {text("taxPercent", "Impuesto sobre los productos, % (0 = sin impuesto)", "decimal")}
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-accent" checked={form.taxIncluded} onChange={(e) => update({ taxIncluded: e.target.checked })} />
          Los precios ya incluyen el impuesto
        </label>
        {text("wholesaleMinimumOrder", "Pedido mínimo mayorista", "decimal")}
      </Group>

      <Group title="Métodos de pago">
        {PAYMENTS.map(([method, label, note]) => (
          <label key={method} className="flex min-h-11 items-center gap-3 text-sm font-medium">
            <input type="checkbox" className="size-5" checked={form.paymentMethods[method]}
              onChange={(e) => update({ paymentMethods: { ...form.paymentMethods, [method]: e.target.checked } })} />
            <span>{label}{note && <span className="block text-xs font-normal text-muted">{note}</span>}</span>
          </label>
        ))}
      </Group>

      <Group title="Mensaje de WhatsApp">
        {text("alertsPhone", "WhatsApp que recibe avisos de pedidos", "tel")}
        <p className="text-xs text-muted">Al confirmar, el cliente puede avisar a este número. No se envían mensajes automáticos.</p>
        <textarea className="field min-h-24 w-full py-2" aria-label="Mensaje de WhatsApp" maxLength={500}
          value={form.whatsappTemplate} onChange={(e) => update({ whatsappTemplate: e.target.value })} />
        <p className="text-xs text-muted">Admite {"{cliente}, {pedido}, {total} y {estado}"}.</p>
        {link && (
          <p className="rounded-xl bg-surface p-3 text-sm" aria-label="Vista previa">
            {new URL(link).searchParams.get("text")}
          </p>
        )}
      </Group>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar ajustes"}</button>
        <Status notice={notice} />
      </div>
    </form>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-hairline p-4 shadow-card">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Status({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p role="status" className={`text-sm font-medium ${notice.ok ? "text-success" : "text-danger"}`}>{notice.text}</p>;
}

function ImageField({ label, url, busy, onPick, onRemove }: {
  label: string;
  url: string;
  busy: boolean;
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  return (
    <div className="text-sm font-medium">
      {label}
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {url && <Image src={url} alt="" width={160} height={48} unoptimized className="h-12 w-auto max-w-40 rounded-lg border border-hairline object-contain" />}
        <input type="file" accept="image/*" aria-label={label} disabled={busy}
          className="min-w-0 flex-1 text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-surface file:px-4 file:font-semibold"
          onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ""; }} />
        {url && <button type="button" className="btn-secondary" onClick={onRemove}>Quitar</button>}
      </div>
    </div>
  );
}
