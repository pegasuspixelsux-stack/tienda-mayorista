import { Suspense } from "react";
import { ProductDetail } from "@/components/store/ProductDetail";

export default function ProductPage() {
  return (
    <Suspense>
      <ProductDetail />
    </Suspense>
  );
}
