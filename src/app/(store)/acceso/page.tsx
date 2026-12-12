import type { Metadata } from "next";
import { AccessPage } from "@/components/store/AccessPage";

export const metadata: Metadata = { title: "Acceso mayorista" };

export default function LoginPage() {
  return <AccessPage initialTab="pin" />;
}
