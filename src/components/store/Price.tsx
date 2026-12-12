"use client";

import { formatMoney } from "@/lib/pricing";
import type { Product } from "@/types";
import { useStore } from "./StoreProvider";

export function Price({ product, large = false }: { product: Product; large?: boolean }) {
  const { priceOf, settings } = useStore();
  const price = priceOf(product);
  return (
    <div className="tabular-nums">
      {price.savingsPerUnit > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs">
          <span className="rounded-md bg-success/10 px-1.5 py-0.5 font-semibold text-success">
            Nivel {price.tier} · −{price.discountPercent}%
          </span>
          <s className="text-muted">{formatMoney(price.listPrice, settings)}</s>
        </p>
      )}
      <p className={`font-semibold tracking-tight ${large ? "text-3xl" : "text-xl"}`}>
        {formatMoney(price.unitPrice, settings)}
      </p>
    </div>
  );
}

export function StockLabel({ product }: { product: Product }) {
  const [color, text] =
    product.stock <= 0
      ? ["text-danger", "Agotado"]
      : product.stock <= product.minStock
        ? ["text-warning", `Quedan ${product.stock}`]
        : ["text-success", `${product.stock} disponibles`];
  return <p className={`text-xs font-medium tabular-nums ${color}`}>{text}</p>;
}
