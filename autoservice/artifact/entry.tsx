import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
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
import { MiniApp } from "@/components/tg/MiniApp";
import { AdminShell } from "@/components/admin/AdminShell";
import Overview from "@/app/admin/(panel)/page";
import FeedbackPage from "@/app/admin/(panel)/feedback/page";
import ChatsPage from "@/app/admin/(panel)/chats/page";
import QaPage from "@/app/admin/(panel)/qa/page";
import ContentPage from "@/app/admin/(panel)/content/page";
import ServicesPage from "@/app/admin/(panel)/services/page";
import ReviewsPage from "@/app/admin/(panel)/reviews/page";
import type { Review, Service, SiteSettings } from "@/lib/content/types";
import { installFetchShim } from "./backend";
import { interceptLinks, usePathname } from "./router";

installFetchShim();
interceptLinks();

type Site = { settings: SiteSettings; services: Service[]; reviews: Review[] };

const adminPages: Record<string, () => React.ReactNode> = {
  "/admin": () => <Overview />,
  "/admin/feedback": () => <FeedbackPage />,
  "/admin/chats": () => <ChatsPage />,
  "/admin/qa": () => <QaPage />,
  "/admin/content": () => <ContentPage />,
  "/admin/services": () => <ServicesPage />,
  "/admin/reviews": () => <ReviewsPage />,
};

function App() {
  const path = usePathname();
  const [site, setSite] = useState<Site | null>(null);

  useEffect(() => {
    if (path.startsWith("/admin")) return;
    let live = true;
    void fetch("/api/site")
      .then((r) => r.json() as Promise<Site>)
      .then((d) => live && setSite(d));
    return () => {
      live = false;
    };
  }, [path]);

  useEffect(() => {
    document.title = path.startsWith("/admin")
      ? "Админ-панель — Usta Servis"
      : path === "/tg"
        ? "Usta Servis в Telegram"
        : "Usta Servis — автосервис в Ташкенте";
  }, [path]);

  let body: React.ReactNode;
  if (path.startsWith("/admin")) {
    body = <AdminShell key="admin">{(adminPages[path] ?? adminPages["/admin"])()}</AdminShell>;
  } else if (!site) {
    body = <div className="grid min-h-svh place-items-center text-[15px] text-ink-3">Загрузка</div>;
  } else if (path === "/tg") {
    body = (
      <div className="min-h-svh bg-raised md:py-8">
        <div className="mx-auto max-w-[420px] overflow-hidden md:rounded-[24px] md:shadow-paper [&>div]:md:h-[780px]">
          <MiniApp settings={site.settings} services={site.services} />
        </div>
      </div>
    );
  } else {
    const { settings, services, reviews } = site;
    body = (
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
          <Services services={services} />
          <Workshop about={settings.about} />
          <Process />
          <Reviews reviews={reviews} />
          <Contacts contacts={settings.contacts} services={services} />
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

  return body;
}

createRoot(document.getElementById("root")!).render(<App />);
