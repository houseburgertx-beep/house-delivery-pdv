import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "House 190 Hamburgueria — Delivery & Painel PDV",
  description:
    "Cardápio digital próprio, painel de pedidos e PDV integrados à API Takeat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={poppins.variable}>
      <body className="font-sans antialiased bg-[#ffffff] text-[#222222]">
        {children}
      </body>
    </html>
  );
}
