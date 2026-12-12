import Image from "next/image";
import { BoxIcon } from "@/components/Icons";
import type { Product } from "@/types";

/** Pide a ImageKit la variante cuadrada del tamaño necesario. */
function sized(url: string, size: number) {
  if (!url.startsWith("https://ik.imagekit.io/")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}tr=w-${size},h-${size}`;
}

export function ProductImage({
  product,
  size = 600,
  className = "",
}: {
  product: Pick<Product, "imageUrls" | "name">;
  size?: number;
  className?: string;
}) {
  const url = product.imageUrls[0];
  return (
    <div className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-surface text-muted ${className}`}>
      {url ? (
        <Image src={sized(url, size)} alt={product.name} fill unoptimized className="object-cover" />
      ) : (
        <BoxIcon size={40} />
      )}
    </div>
  );
}
