import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InkFix — print PDFs without black ink",
  description:
    "Turn black text in any PDF into blue, brown, teal or any color you choose. Free, private and entirely in your browser.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
