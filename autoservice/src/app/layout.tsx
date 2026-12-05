import type { Metadata, Viewport } from "next";
import { Golos_Text, JetBrains_Mono, Roboto_Condensed } from "next/font/google";
import "./globals.css";

const golos = Golos_Text({
  subsets: ["latin", "cyrillic"],
  variable: "--font-golos",
  display: "swap",
});

const condensed = Roboto_Condensed({
  subsets: ["latin", "cyrillic"],
  variable: "--font-roboto-condensed",
  weight: ["600", "700"],
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains",
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Usta Servis — автосервис в Ташкенте",
  description:
    "Ремонт и обслуживание автомобилей в Ташкенте. Цена в сумах до начала работ, заказ-наряд, гарантия.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
};

export const viewport: Viewport = {
  themeColor: "#090c12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ru"
      className={`${golos.variable} ${condensed.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
