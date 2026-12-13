"use client";

/** Las ofertas de la portada, con vista previa y recorte de fondo. */
import { useState, type FormEvent } from "react";
import { OfferBlock } from "@/components/home/OfferBlock";
import { offerSlide } from "@/components/home/offerSlide";
import { parseMoney } from "@/lib/csv";
import {
  blankOffer, OFFER_CORNERS, OFFER_SLOTS, OFFER_TONES, offerCategoryProducts, offerSlides, parseOffers, toOfferDraft, type OfferDraft,
} from "@/lib/offers";
import { priceProduct } from "@/lib/pricing";
import type { FrontOffer } from "@/types";
import { useAdmin } from "./AdminProvider";
import { CutoutButton } from "./CutoutButton";

export function OffersEditor() {
  const { offers, loading } = useAdmin();
  if (loading) return <p className="text-muted">Cargando ofertas…</p>;
  return <Editor initial={offers} />;
}

function Editor({ initial }: { initial: FrontOffer[] }) {
  const { products, categories, settings, saveOffers, saveProduct } = useAdmin();
  const all = products.filter((p) => p.active);
  // Con categoría Ofertas solo se puede elegir entre sus productos.
  const fromCategory = offerCategoryProducts(all, categories);
  const active = fromCategory.length ? fromCategory : all;
  const [drafts, setDrafts] = useState<OfferDraft[]>(() => {
    const start = offerSlides(initial, all, categories).map((s) => s.offer);
    return Array.from({ length: OFFER_SLOTS }, (_, i) => toOfferDraft(start[i] ?? blankOffer(i)));
  });
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  function update(index: number, change: Partial<OfferDraft>) {
    setDrafts((list) => list.map((d, i) => (i === index ? { ...d, ...change } : d)));
    setNotice(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = parseOffers(drafts, active);
    if ("error" in result) return setNotice({ ok: false, text: result.error });
    setSaving(true);
    try {
      await saveOffers(result.offers);
      setNotice({ ok: true, text: "Ofertas guardadas." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "No se pudo guardar." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-sm font-medium">
      <div>
        <h2 className="text-lg font-semibold">Ofertas Front Page</h2>
        <p className="font-normal text-muted">
          {fromCategory.length
            ? `Salen de la categoría «Ofertas» (${fromCategory.length} productos).`
            : "Crea una categoría «Ofertas» y asígnale productos para que las tarjetas salgan de ella."}
        </p>
        <p className="font-normal text-muted">
          El precio promocional es el que se cobra. Un mayorista paga el menor entre la oferta y su precio de nivel.
        </p>
      </div>
      {drafts.map((draft, index) => {
        const product = active.find((p) => p.id === draft.productId);
        const { price, ...offer } = draft;
        const promoPrice = parseMoney(price) ?? undefined;
        return (
          <fieldset key={index} className="space-y-3 rounded-2xl border border-hairline p-3">
            <legend className="px-1 font-semibold">Oferta {index + 1}</legend>
            <label className="block">Producto
              <select className="field mt-1 w-full" value={draft.productId} onChange={(e) => update(index, { productId: e.target.value })}>
                <option value="">Sin oferta</option>
                {active.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.unit}</option>)}
              </select>
            </label>
            {product && (
              <>
                <OfferBlock className="h-56 rounded-2xl"
                  slide={offerSlide(offer, product,
                    priceProduct(product, 1, { tierDiscounts: settings.tierDiscounts, offers: [{ ...offer, promoPrice }] }),
                    settings)} />
                <CutoutButton key={product.id} name={product.name} sourceUrl={product.imageUrls[0]}
                  done={Boolean(product.transparentImageUrl)}
                  onDone={async (url) => {
                    const rest = { ...product };
                    delete rest.transparentImageUrl;
                    await saveProduct({ product: { ...rest, ...(url && { transparentImageUrl: url }) } });
                  }} />
                <label className="block">Etiqueta
                  <input className="field mt-1 w-full" maxLength={24} value={draft.badge} onChange={(e) => update(index, { badge: e.target.value })} />
                </label>
                <label className="block">Título (vacío: nombre del producto)
                  <input className="field mt-1 w-full" maxLength={60} value={draft.title} onChange={(e) => update(index, { title: e.target.value })} />
                </label>
                <label className="block">Subtítulo (vacío: presentación)
                  <input className="field mt-1 w-full" maxLength={90} value={draft.subtitle} onChange={(e) => update(index, { subtitle: e.target.value })} />
                </label>
                <label className="block">Precio promocional (vacío: sin oferta; público {(product.basePrice / 100).toFixed(2)})
                  <input className="field mt-1 w-full tabular-nums" inputMode="decimal" value={draft.price} onChange={(e) => update(index, { price: e.target.value })} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">Color
                    <select className="field mt-1 w-full" value={draft.tone} onChange={(e) => update(index, { tone: e.target.value as FrontOffer["tone"] })}>
                      {Object.entries(OFFER_TONES).map(([value, t]) => <option key={value} value={value}>{t.label}</option>)}
                    </select>
                  </label>
                  <label className="block">Luz desde
                    <select className="field mt-1 w-full" value={draft.corner} onChange={(e) => update(index, { corner: e.target.value as FrontOffer["corner"] })}>
                      {Object.entries(OFFER_CORNERS).map(([value, c]) => <option key={value} value={value}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
              </>
            )}
          </fieldset>
        );
      })}
      {notice && <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "text-success" : "text-danger"}>{notice.text}</p>}
      <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar ofertas"}</button>
    </form>
  );
}
