/** Firma de un solo uso para subir a ImageKit desde el navegador. */
import { createHmac, randomUUID } from "node:crypto";
import { connection } from "next/server";
import { fail, requireStaff } from "@/lib/firebase-server/require-admin";

export async function GET(request: Request) {
  await connection();
  const denied = await requireStaff(request, ["admin", "catalog"]);
  if (denied) return denied;

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY;
  if (!privateKey || !publicKey) return fail(503, "Configura las claves de ImageKit.");

  const token = randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 600;
  const signature = createHmac("sha1", privateKey).update(token + expire).digest("hex");
  return Response.json({ token, expire, signature, publicKey });
}
