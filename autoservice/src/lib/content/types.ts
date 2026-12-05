export type SiteSettings = {
  brand: string;
  hero: {
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
  };
  workOrder: {
    number: string;
    plate: string;
    car: string;
    mileage: string;
    lines: { title: string; price: number }[];
  };
  about: {
    title: string;
    text: string;
    facts: { value: string; label: string }[];
  };
  contacts: {
    address: string;
    landmark: string;
    phone: string;
    phoneSecondary: string;
    telegram: string;
    hours: string;
    mapUrl: string;
  };
  assistant: {
    greeting: string;
    suggestions: string[];
  };
};

export type Service = {
  id: number;
  category: string;
  title: string;
  description: string;
  priceFrom: number;
  priceTo: number | null;
  isFrom: boolean;
  duration: string;
  sort: number;
  isActive: boolean;
};

export type Review = {
  id: number;
  author: string;
  car: string;
  text: string;
  rating: number;
  isPublished: boolean;
  createdAt: string;
};

export type SiteData = {
  settings: SiteSettings;
  services: Service[];
  reviews: Review[];
};

export const SERVICE_CATEGORIES = [
  "Обслуживание",
  "Ремонт",
  "Электрика",
  "Кондиционер",
  "Шины",
  "ГБО",
] as const;
