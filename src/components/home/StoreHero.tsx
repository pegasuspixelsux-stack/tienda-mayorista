"use client";

/** Hero de la portada. Móvil: foto arriba y texto debajo; escritorio: texto a la izquierda.
 * Foto: "Fruit section of a grocery store", Wikimedia Commons, CC0. */
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store/StoreProvider";
import { StoreMark } from "./StoreMark";

export function StoreHero() {
  const { user, settings, setAccess } = useStore();
  const secondary = "inline-flex min-h-11 items-center justify-center rounded-full px-3 text-center lg:px-5 text-sm font-semibold ring-1 ring-white/60 hover:bg-white/10";

  return (
    <section aria-labelledby="titulo-hero" className="relative overflow-hidden lg:h-[26rem] rounded-3xl bg-[#0a2a66] text-white shadow-card">
      <div className="relative h-44 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-3/5">
        <Image src="/hero-supermercado.jpg" alt="" fill priority sizes="(min-width: 64rem) 850px, 100vw" className="object-cover" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-[#0a2a66] to-transparent to-60% lg:hidden" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 max-lg:hidden"
        style={{ background: "linear-gradient(to right, #0a2a66 40%, rgb(10 42 102 / 0.8) 55%, rgb(10 42 102 / 0) 85%)" }} />
      <div className="relative flex flex-col items-start gap-3 p-4 pt-1 lg:h-full lg:w-1/2 lg:justify-center lg:gap-5 lg:p-0 lg:pl-14">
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
