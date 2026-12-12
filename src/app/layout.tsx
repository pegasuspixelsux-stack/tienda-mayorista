import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// El eje óptico (opsz) da el corte "Inter Display" en títulos con una sola fuente.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "Distribuidora Central",
  description: "Catálogo minorista y mayorista",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
