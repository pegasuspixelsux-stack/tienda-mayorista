"use client";

import { MinusIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import type { Product } from "@/types";
import { useStore } from "./StoreProvider";

/** "Agregar" de un toque; con unidades en el carrito pasa a selector - / +. */
export function QuantityControl({ product }: { product: Product }) {
  const { quantityOf, setQuantity } = useStore();
  const quantity = quantityOf(product.id);

  if (quantity === 0) {
    return (
      <button type="button" className="btn-primary w-full" disabled={product.stock <= 0} onClick={() => setQuantity(product.id, 1)}>
        {product.stock > 0 ? "Agregar" : "Agotado"}
      </button>
    );
  }

  return (
    <div className="flex min-h-11 w-full items-center justify-between rounded-full bg-canvas ring-1 ring-hairline">
      <button type="button" className="btn-icon" onClick={() => setQuantity(product.id, quantity - 1)}
        aria-label={quantity === 1 ? `Quitar ${product.name}` : "Una unidad menos"}>
        {quantity === 1 ? <TrashIcon size={18} /> : <MinusIcon size={18} />}
      </button>
      <input
        key={quantity}
        defaultValue={quantity}
        inputMode="numeric"
        aria-label={`Cantidad de ${product.name}`}
        className="w-10 min-w-0 flex-1 bg-transparent text-center text-base font-semibold tabular-nums"
        onBlur={(e) => {
          const next = Number(e.target.value);
          e.target.value = String(quantity);
          if (Number.isInteger(next) && next > 0) setQuantity(product.id, next);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <button type="button" className="btn-icon" aria-label="Una unidad más" disabled={quantity >= product.stock}
        onClick={() => setQuantity(product.id, quantity + 1)}>
        <PlusIcon size={18} />
      </button>
    </div>
  );
}
