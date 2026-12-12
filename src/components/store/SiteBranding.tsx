"use client";

/** Título de la pestaña e icono definidos en Configuración. */
import { useEffect } from "react";

/** Título que Next pone en las páginas sin uno propio (ver app/layout.tsx). */
const DEFAULT_TITLE = "Distribuidora Central";

export function SiteBranding({ title, iconUrl }: { title: string; iconUrl?: string }) {
  useEffect(() => {
    let page = DEFAULT_TITLE;
    let written = "";
    const apply = () => {
      if (document.title !== written) page = document.title || DEFAULT_TITLE;
      written = page === DEFAULT_TITLE ? title : `${page} · ${title}`;
      if (document.title !== written) document.title = written;
      if (!iconUrl) return;
      for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')) {
        if (link.getAttribute("href") === iconUrl) continue;
        link.removeAttribute("type");
        link.removeAttribute("sizes");
        link.href = iconUrl;
      }
    };
    apply();
    // Next reescribe la cabecera al navegar.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = page;
    };
  }, [title, iconUrl]);

  return null;
}
