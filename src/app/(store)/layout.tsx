import { Suspense } from "react";
import { CartDrawer } from "@/components/store/CartDrawer";
import { Header } from "@/components/store/Header";
import { StoreProvider } from "@/components/store/StoreProvider";
import { TabBar } from "@/components/store/TabBar";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10">
        {children}
      </main>
      {/* usePathname suspende en rutas dinámicas. */}
      <Suspense>
        <TabBar />
      </Suspense>
      <CartDrawer />
    </StoreProvider>
  );
}
