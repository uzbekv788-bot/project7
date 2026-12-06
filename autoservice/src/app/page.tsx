import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Services } from "@/components/site/Services";
import { Process } from "@/components/site/Process";
import { Brands } from "@/components/site/Brands";
import { PriceFirst } from "@/components/site/PriceFirst";
import { Workshop } from "@/components/site/Workshop";
import { Reviews } from "@/components/site/Reviews";
import { Contacts } from "@/components/site/Contacts";
import { Footer } from "@/components/site/Footer";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { GiftLauncher } from "@/components/game/GiftLauncher";
import { getSiteData } from "@/lib/content/load";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { settings, services, reviews } = await getSiteData();
  const active = services.filter((s) => s.isActive).sort((a, b) => a.sort - b.sort);
  const published = reviews.filter((r) => r.isPublished);

  return (
    <>
      <Header
        brand={settings.brand}
        phone={settings.contacts.phone}
        hours={settings.contacts.hours}
        telegram={settings.contacts.telegram}
      />
      <main className="overflow-x-clip">
        <Hero settings={settings} />
        <Brands />
        <PriceFirst order={settings.workOrder} />
        <Services services={active} />
        <Workshop about={settings.about} />
        <Process />
        <Reviews reviews={published} />
        <Contacts contacts={settings.contacts} services={active} />
      </main>
      <Footer brand={settings.brand} contacts={settings.contacts} />
      <GiftLauncher />
      <ChatWidget
        greeting={settings.assistant.greeting}
        suggestions={settings.assistant.suggestions}
      />
    </>
  );
}
