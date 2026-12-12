import type { Metadata } from "next";
import { CategoryList } from "@/components/store/CategoryList";

export const metadata: Metadata = { title: "Categorías" };

export default function CategoriesPage() {
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold">Categorías</h1>
      <CategoryList />
    </>
  );
}
