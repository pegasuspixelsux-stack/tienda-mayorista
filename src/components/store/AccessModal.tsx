"use client";

/** Modal de compra mayorista; se abre desde la cabecera, el carrito o el pie. */
import { useEffect, useRef } from "react";
import { CloseIcon } from "@/components/Icons";
import { AccessForms } from "./AccessForms";
import { useStore } from "./StoreProvider";

export function AccessModal() {
  const { access, setAccess } = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => setAccess(null);

  useEffect(() => {
    if (access) dialog.current?.showModal();
    else dialog.current?.close();
  }, [access]);

  return (
    <dialog ref={dialog} onClose={close} onClick={(e) => e.target === e.currentTarget && close()} aria-label="Comprar como Mayorista"
      className="sheet m-auto max-h-[92dvh] w-[min(27rem,calc(100%-1.5rem))] rounded-card bg-canvas p-4 text-ink shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Comprar como Mayorista</h2>
        <button type="button" className="btn-icon" aria-label="Cerrar" onClick={close}><CloseIcon /></button>
      </div>
      {access && <AccessForms initialTab={access} onSignedIn={close} />}
    </dialog>
  );
}
