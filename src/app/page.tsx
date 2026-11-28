import { Footer } from "@/components/Footer";
import { Generator } from "@/components/Generator";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Generator />
      </main>
      <Footer />
    </>
  );
}
