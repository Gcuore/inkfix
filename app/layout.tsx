import type { Metadata, Viewport } from "next";
import "glisse/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "InkFix — Stampa senza nero",
  description:
    "Il nero del PDF diventa il colore che hai in cartuccia. Gratis, nel browser, senza caricare nulla.",
  applicationName: "InkFix",
  appleWebApp: { capable: true, title: "InkFix", statusBarStyle: "default" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="it" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
