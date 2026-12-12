import type { Metadata } from "next";
import { AccessPage } from "@/components/store/AccessPage";

export const metadata: Metadata = { title: "Solicitar cuenta mayorista" };

export default function RequestAccountPage() {
  return <AccessPage initialTab="request" />;
}
