import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "House Delivery & PDV — Canal Próprio Integrado à Takeat",
  description:
    "Vitrine própria de delivery, painel de pedidos e PDV rápido integrados à API Takeat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
