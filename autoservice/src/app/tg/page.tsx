import { MiniApp } from "@/components/tg/MiniApp";
import { getSiteData } from "@/lib/content/load";

export const dynamic = "force-dynamic";

export default async function TgPage() {
  const { settings, services } = await getSiteData();
  return (
    <MiniApp
      settings={settings}
      services={services.filter((s) => s.isActive).sort((a, b) => a.sort - b.sort)}
    />
  );
}
