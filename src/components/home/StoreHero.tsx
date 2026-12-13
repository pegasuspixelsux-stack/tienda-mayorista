"use client";

/** Hero de la portada: foto de fondo con un velo azul tras el texto. Foto: "Fruit section of a grocery store", Wikimedia Commons, CC0. */
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store/StoreProvider";
import { StoreMark } from "./StoreMark";

export function StoreHero() {
  const { user, settings, setAccess } = useStore();
  const secondary = "inline-flex min-h-11 items-center justify-center rounded-full px-3 text-center lg:px-5 text-sm font-semibold ring-1 ring-white/60 hover:bg-white/10";

  return (
    <section aria-labelledby="titulo-hero" className="relative overflow-hidden lg:h-[26rem] rounded-3xl bg-[#0a2a66] text-white shadow-card">
      <Image src="/hero-supermercado.jpg" alt="" fill priority sizes="(min-width: 64rem) 1440px, 100vw" className="object-cover" />
      {/* Velo azul radial: en escritorio desde arriba a la izquierda. En móvil el texto
          está abajo, así que en móvil nace de esa esquina y arriba deja ver la foto. */}
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgb(10_42_102/0.92),rgb(10_42_102/0.72)_50%,rgb(10_42_102/0.35)_75%,rgb(10_42_102/0.05))] lg:bg-[radial-gradient(circle_at_top_left,rgb(10_42_102/0.97)_20%,rgb(10_42_102/0.85)_42%,rgb(10_42_102/0.15)_85%)]" />
      <div className="relative flex min-h-[26rem] flex-col items-start justify-end gap-3 p-4 lg:h-full lg:min-h-0 lg:w-1/2 lg:justify-center lg:gap-5 lg:p-0 lg:pl-14">
        <StoreMark />
        <p className="text-xs font-semibold tracking-wide text-white/75 uppercase">{settings.businessName}</p>
        <h2 id="titulo-hero" className="text-2xl leading-tight lg:text-4xl font-semibold tracking-tight text-balance">
          Todo para tu negocio y tu hogar
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-white/85 lg:text-base">
          Compra al detalle como invitado o entra con tu cuenta mayorista y accede a precios por volumen.
        </p>
        <div className="grid grid-cols-2 gap-3 self-stretch lg:flex lg:flex-wrap">
          <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-3 lg:px-5 text-sm font-semibold text-ink active:scale-[0.97]"
            onClick={(e) => e.currentTarget.closest("section")?.parentElement?.querySelector("[data-grid]")?.scrollIntoView({ behavior: "smooth" })}>
            Ver productos
          </button>
          {user?.role === "wholesale" ? (
            <Link href="/cuenta" className={secondary}>Mi cuenta</Link>
          ) : (
            <button type="button" className={secondary} onClick={() => setAccess("pin")}>Acceso mayorista</button>
          )}
        </div>
      </div>
    </section>
  );
}
