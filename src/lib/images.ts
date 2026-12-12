"use client";

/** Foto cuadrada 1:1 en el navegador, sin recortar el producto. */
export async function toSquareImage(source: Blob, max = 1000): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const side = Math.min(max, Math.max(bitmap.width, bitmap.height));
  const scale = side / Math.max(bitmap.width, bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, side, side);
  context.drawImage(bitmap, (side - width) / 2, (side - height) / 2, width, height);
  bitmap.close();

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await encode("image/webp");
  // Safari no codifica WebP (devuelve PNG): ahí se usa JPEG.
  const result = webp?.type === "image/webp" ? webp : await encode("image/jpeg");
  if (!result) throw new Error("No se pudo procesar la imagen.");
  return result;
}

/** Logo: conserva su proporción y la transparencia. */
export async function toLogoImage(source: Blob, max = 600): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!result) throw new Error("No se pudo procesar la imagen.");
  return result;
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

type AuthFetch = (url: string) => Promise<Response>;

/**
 * Convierte y sube a ImageKit; devuelve la URL. En modo demostración la imagen
 * se guarda como data URL (más pequeña, por el límite de localStorage).
 */
export async function storeImage(
  source: Blob,
  name: string,
  { isDemo, authFetch, logo = false }: { isDemo: boolean; authFetch: AuthFetch; logo?: boolean },
): Promise<string> {
  if (isDemo) return toDataUrl(logo ? await toLogoImage(source) : await toSquareImage(source, 500));

  return upload(logo ? await toLogoImage(source) : await toSquareImage(source), name, authFetch);
}

/** PNG ya recortado: se sube tal cual para conservar la transparencia. */
export async function storePng(
  png: Blob,
  name: string,
  { isDemo, authFetch }: { isDemo: boolean; authFetch: AuthFetch },
): Promise<string> {
  return isDemo ? toDataUrl(png) : upload(png, name, authFetch);
}

async function upload(image: Blob, name: string, authFetch: AuthFetch): Promise<string> {
  const auth = await authFetch("/api/admin/imagekit-auth");
  const credentials = await auth.json();
  if (!auth.ok) throw new Error(credentials.error);

  const extension = image.type.split("/")[1] === "jpeg" ? "jpg" : image.type.split("/")[1];
  const form = new FormData();
  form.set("file", image);
  form.set("fileName", `${name.replace(/[^A-Za-z0-9_-]/g, "-")}.${extension}`);
  for (const [key, value] of Object.entries(credentials)) form.set(key, String(value));

  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? "No se pudo subir la imagen.");
  return data.url as string;
}
