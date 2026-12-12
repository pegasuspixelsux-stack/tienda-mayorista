import type { Metadata } from "next";
import { LoginForms } from "@/components/store/LoginForms";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return <LoginForms />;
}
