import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Services } from "@/components/site/Services";
import { Process } from "@/components/site/Process";
import { Reviews } from "@/components/site/Reviews";
import { Contacts } from "@/components/site/Contacts";
import { Footer } from "@/components/site/Footer";
import { ChatWidget } from "@/components/chat/ChatWidget";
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
import { installFetchShim, storageMode } from "./backend";
import { interceptLinks, navigate, usePathname } from "./router";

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

const views = [
  { path: "/", label: "Сайт" },
  { path: "/admin", label: "Админка" },
  { path: "/tg", label: "Mini App" },
];

function Switcher({ path }: { path: string }) {
  const [mode, setMode] = useState<string | null>(null);
  useEffect(() => {
    void storageMode().then(setMode);
  }, []);
  const area = path.startsWith("/admin") ? "/admin" : path;
  return (
    <div
      className={`fixed bottom-4 z-[80] flex items-center gap-1 rounded-[12px] border border-line bg-card/95 p-1 shadow-float backdrop-blur ${
        area === "/admin" ? "right-4" : area === "/tg" ? "left-4 max-md:bottom-[84px] max-md:left-auto max-md:right-4" : "left-4"
      }`}
    >
      {views.map((v) => (
        <button
          key={v.path}
          type="button"
          onClick={() => navigate(v.path)}
          aria-current={area === v.path ? "page" : undefined}
          className={`h-9 rounded-[9px] px-3 text-[13px] font-medium transition-colors duration-150 ${
            area === v.path ? "bg-ink text-white" : "text-ink-2 hover:bg-raised"
          }`}
        >
          {v.label}
        </button>
      ))}
      {mode && (
        <span
          title={mode === "db" ? "Данные в базе артефакта, общие для всех, кто его открыл" : "Данные только в этом браузере"}
          className="hidden px-2 text-[12px] text-ink-3 sm:inline"
        >
          {mode === "db" ? "База: артефакт" : "База: браузер"}
        </span>
      )}
    </div>
  );
}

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
    document.title = path.startsWith("/admin") ? "Админ-панель — Usta Servis" : path === "/tg" ? "Usta Servis в Telegram" : "Usta Servis — автосервис в Ташкенте";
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
        <Header brand={settings.brand} phone={settings.contacts.phone} />
        <main className="overflow-x-clip">
          <Hero settings={settings} />
          <Services services={services} />
          <Process about={settings.about} />
          <Reviews reviews={reviews} />
          <Contacts contacts={settings.contacts} services={services} />
        </main>
        <Footer brand={settings.brand} address={settings.contacts.address} />
        <ChatWidget greeting={settings.assistant.greeting} suggestions={settings.assistant.suggestions} />
      </>
    );
  }

  return (
    <>
      {body}
      <Switcher path={path} />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
