import type { Metadata } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/400-italic.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/700-italic.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "material-symbols/outlined.css";
import "./globals.css";
import { AppHeader } from "@/components/app-header";
import { AppFooter } from "@/components/app-footer";

export const metadata: Metadata = {
  title: {
    default: "Kedai Makan Qiu-Qiu — Platform Operasional Restoran",
    template: "%s | Kedai Makan Qiu-Qiu",
  },
  description:
    "Platform pemesanan digital pelanggan, kitchen display system (KDS), kasir POS, dan manajemen operasional Kedai Makan Qiu-Qiu.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col bg-parchment-white font-sans text-body-md text-on-surface">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-label-lg focus:text-on-primary focus:shadow-lg"
        >
          Lewati ke konten utama
        </a>
        <AppHeader />
        <main
          id="main-content"
          tabIndex={-1}
          className="w-full flex-1 bg-parchment-white pt-14 pb-12 outline-none"
        >
          {children}
        </main>
        <AppFooter />
      </body>
    </html>
  );
}
