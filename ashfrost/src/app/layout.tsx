import type { Metadata, Viewport } from "next";
import "@fontsource-variable/texturina/opsz.css";
import "@fontsource-variable/piazzolla/opsz.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "./globals.css";
import Header from "@/components/Header";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: { default: "Ashfrost: the unofficial God of War quiz", template: "%s | Ashfrost" },
  description: "A fan-made quiz about the God of War games, from Olympus to Jötunheim, in English and Russian, with AI questions checked against known lore.",
};
export const viewport: Viewport = { themeColor: "#07080a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <Providers>
          <Header />
          <main id="main">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
