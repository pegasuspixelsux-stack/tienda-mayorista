"use client";

/** Hero de escritorio: presentación de la tienda a la izquierda, foto a la derecha.
 * Foto: "Fruit section of a grocery store", Wikimedia Commons, CC0. */
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store/StoreProvider";
import { StoreMark } from "./StoreMark";

export function StoreHero() {
  const { user, settings, setAccess } = useStore();
  const secondary = "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold ring-1 ring-white/60 hover:bg-white/10";

  return (
    <section aria-labelledby="titulo-hero" className="relative h-[26rem] overflow-hidden rounded-3xl bg-[#0a2a66] text-white shadow-card">
      <div className="absolute inset-y-0 right-0 w-3/5">
        <Image src="/hero-supermercado.jpg" alt="" fill priority sizes="700px" className="object-cover" />
      </div>
      <div aria-hidden="true" className="absolute inset-0"
        style={{ background: "linear-gradient(to right, #0a2a66 40%, rgb(10 42 102 / 0.8) 55%, rgb(10 42 102 / 0) 85%)" }} />
      <div className="relative flex h-full w-1/2 flex-col items-start justify-center gap-5 pl-14">
        <StoreMark />
        <p className="text-xs font-semibold tracking-wide text-white/75 uppercase">{settings.businessName}</p>
        <h2 id="titulo-hero" className="text-4xl leading-tight font-semibold tracking-tight text-balance">
          Todo para tu negocio y tu hogar
        </h2>
        <p className="max-w-md text-base leading-relaxed text-white/85">
          Compra al detalle como invitado o entra con tu cuenta mayorista y accede a precios por volumen.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-ink active:scale-[0.97]"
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
