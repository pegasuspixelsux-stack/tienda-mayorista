import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { AccessModal } from "@/components/store/AccessModal";
import { CartDrawer } from "@/components/store/CartDrawer";
import { MaintenanceGate } from "@/components/store/MaintenanceGate";
import { Header } from "@/components/store/Header";
import { StoreProvider } from "@/components/store/StoreProvider";
import { TabBar } from "@/components/store/TabBar";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-1 pb-12 md:px-8 lg:pt-4 md:pb-16">
        <MaintenanceGate>{children}</MaintenanceGate>
      </main>
      <Footer />
      {/* usePathname suspende en rutas dinámicas. */}
      <Suspense>
        <TabBar />
      </Suspense>
      <CartDrawer />
      <AccessModal />
    </StoreProvider>
  );
}
