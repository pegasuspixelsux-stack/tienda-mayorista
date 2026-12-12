import type { Product } from "../types";

/** Lee un documento de producto y descarta los campos que ya no existen. */
export function toProduct(data: Record<string, unknown>): Product {
  const { id, name, categoryId, description, unit, quantity, basePrice, imageUrls, transparentImageUrl, active, createdAt, updatedAt } =
    data as unknown as Product & { quantity?: string };
  return {
    id,
    name,
    categoryId,
    description: description ?? "",
    // Los productos antiguos guardaban la medida aparte y "Unidad" como unidad.
    unit: quantity && (!unit || unit === "Unidad") ? quantity : (unit ?? ""),
    basePrice,
    imageUrls: imageUrls ?? [],
    ...(transparentImageUrl && { transparentImageUrl }),
    active,
    createdAt,
    updatedAt,
  };
}
