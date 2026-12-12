"use client";

import { PrinterIcon } from "./Icons";

/** Imprime solo la etiqueta que contiene al botón, mediante un iframe oculto. */
export function PrintLabelButton() {
  function print(button: HTMLButtonElement) {
    const label = button.closest("[data-barcode-label]")?.querySelector("svg");
    if (!label) return;

    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    document.body.append(frame);
    const view = frame.contentWindow!;
    const doc = view.document;

    const style = doc.createElement("style");
    // 37.29 mm es el ancho nominal (100 %) de un EAN-13.
    style.textContent = "@page{margin:4mm}body{margin:0}svg{width:37.29mm;height:auto}";
    doc.head.append(style);
    doc.body.append(doc.importNode(label, true));

    view.addEventListener("afterprint", () => frame.remove());
    view.focus();
    view.print();
  }

  return (
    <button
      type="button"
      onClick={(event) => print(event.currentTarget)}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent"
    >
      <PrinterIcon size={18} />
      Imprimir etiqueta
    </button>
  );
}
