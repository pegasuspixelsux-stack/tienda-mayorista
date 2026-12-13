"use client";

/** Primera columna del hero de escritorio: presenta la tienda. */
import { useStore } from "@/components/store/StoreProvider";

export function StoreIntro() {
  const { businessName } = useStore().settings;
  return (
    <div className="flex h-84 flex-col justify-center gap-3 px-4 text-white">
      <p className="text-xs font-semibold tracking-wide text-white/75 uppercase">{businessName}</p>
      <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance">
        Todo para tu negocio y tu hogar
      </h2>
      <p className="text-sm leading-relaxed text-white/85">
        Compra al detalle como invitado o entra con tu cuenta mayorista y accede a precios por volumen.
      </p>
    </div>
  );
}
