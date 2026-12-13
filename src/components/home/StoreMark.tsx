"use client";

/** Logo de la tienda (o su icono o iniciales) sobre una ficha blanca. */
import Image from "next/image";
import { useStore } from "@/components/store/StoreProvider";

export function StoreMark() {
  const { logoUrl, iconUrl, businessName } = useStore().settings;
  const url = logoUrl || iconUrl;
  const initials = businessName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span aria-hidden="true" className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-white px-1.5 text-xs font-semibold text-ink shadow-card">
      {url ? <Image src={url} alt="" width={96} height={24} unoptimized className="h-6 w-auto max-w-24 object-contain" /> : initials}
    </span>
  );
}
