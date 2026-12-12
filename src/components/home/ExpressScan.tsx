"use client";

/** Pedido express: cada lectura agrega una unidad y permite seguir escaneando. */
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { CloseIcon, ScanIcon } from "@/components/Icons";
import { useStore } from "@/components/store/StoreProvider";

export type ScanState = { open: boolean; message?: string };

export function ExpressScan({ state, onChange }: { state: ScanState; onChange: (next: ScanState) => void }) {
  const { products, quantityOf, setQuantity, setCartOpen } = useStore();

  function detect(code: string) {
    const product = products.find((p) => p.ean13 === code);
    if (!product) return onChange({ open: false, message: `No tenemos el código ${code}.` });
    const quantity = quantityOf(product.id);
    if (quantity >= product.stock) return onChange({ open: false, message: `${product.name}: sin más stock.` });
    setQuantity(product.id, quantity + 1);
    onChange({ open: false, message: `Agregado: ${product.name} (${quantity + 1})` });
  }

  return (
    <>
      {state.open && <BarcodeScanner onDetect={detect} onClose={() => onChange({ open: false })} />}
      {state.message && (
        <div role="status" className="material fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-2xl border border-hairline p-3 shadow-card md:bottom-6">
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm font-medium">{state.message}</p>
            <button type="button" className="btn-icon -mt-2 -mr-2" aria-label="Cerrar aviso" onClick={() => onChange({ open: false })}><CloseIcon size={18} /></button>
          </div>
          <div className="mt-1 flex gap-2">
            <button type="button" className="btn-primary flex-1" onClick={() => onChange({ open: true })}><ScanIcon size={18} />Escanear otro</button>
            <button type="button" className="btn-secondary" onClick={() => setCartOpen(true)}>Ver carrito</button>
          </div>
        </div>
      )}
    </>
  );
}
