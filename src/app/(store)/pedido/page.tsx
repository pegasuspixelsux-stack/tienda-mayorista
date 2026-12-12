import type { Metadata } from "next";
import { OrderTracking } from "@/components/store/OrderTracking";

export const metadata: Metadata = { title: "Seguir mi pedido" };

export default function TrackingPage() {
  return <OrderTracking />;
}
