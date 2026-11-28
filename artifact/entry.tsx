import { createRoot } from "react-dom/client";
import { Footer } from "@/components/Footer";
import { Generator } from "@/components/Generator";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { AppProvider } from "@/providers/AppProvider";

(function initTheme() {
  const root = document.documentElement;
  if (root.dataset.theme === "light" || root.dataset.theme === "dark") return;
  let theme: string | null = null;
  try {
    theme = localStorage.getItem("smm-spark:theme");
  } catch {
    /* storage unavailable */
  }
  if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  root.dataset.theme = theme;
})();

createRoot(document.getElementById("root")!).render(
  <AppProvider>
    <Header />
    <main>
      <Hero />
      <Generator />
    </main>
    <Footer />
  </AppProvider>,
);
