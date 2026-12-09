import type { DeckInput } from "../overflow/fit";
import type { LayoutId, SlideContent } from "../model/types";

type L = Exclude<LayoutId, "freeform">;

export const SAMPLE_RU: Record<L, SlideContent> = {
  title: {
    eyebrow: "Стратегическая сессия · Декабрь 2026",
    title: "Рост без потери качества: план на 2027 год",
    subtitle: "Как удвоить выручку онлайн-направления и сохранить NPS выше 60",
    footer: "Ольга Смирнова, директор по развитию",
  },
  section: { eyebrow: "02", title: "Рынок и конкуренты", subtitle: "Где мы находимся и куда движется спрос" },
  "title-body": {
    eyebrow: "Контекст",
    title: "Почему мы меняем стратегию именно сейчас",
    bullets: [
      "Онлайн-продажи выросли на **38%** за год, но маржинальность снизилась до 14%",
      "Стоимость привлечения клиента увеличилась в 1,6 раза из-за роста цен на рекламу",
      "Конкуренты запустили подписку и забирают самых лояльных покупателей",
      "У нас есть сильный бренд и данные о 2,4 млн клиентов — их пора использовать",
    ],
  },
  "two-column": {
    title: "Две модели роста",
    columns: [
      {
        heading: "Экстенсивная",
        text: "Больше рекламы, больше каналов, больше ассортимента. Быстрый эффект, но растущие затраты и падающая маржа.",
      },
      {
        heading: "Интенсивная",
        text: "Удержание, повторные покупки и рост среднего чека за счёт персонализации. Медленнее на старте, устойчивее на дистанции.",
      },
    ],
  },
  "three-column": {
    eyebrow: "Приоритеты",
    title: "Три направления на 2027 год",
    columns: [
      {
        heading: "Подписка",
        text: "Запуск программы с бесплатной доставкой и ранним доступом к коллекциям.",
      },
      { heading: "Персонализация", text: "Рекомендации на основе истории покупок в приложении и рассылках." },
      { heading: "Офлайн-точки выдачи", text: "200 новых пунктов в городах-миллионниках за счёт партнёров." },
    ],
  },
  quote: {
    quote: {
      text: "Клиенты не уходят к конкурентам из-за цены. Они уходят, когда перестают чувствовать, что их помнят.",
      author: "Анна Ковалёва",
      role: "руководитель клиентского сервиса",
    },
  },
  "big-number": {
    title: "Итоги 2026 года",
    metrics: [
      { value: "2,4 млн", label: "активных клиентов", note: "+18% к 2025" },
      { value: "38%", label: "рост онлайн-продаж", note: "при среднем по рынку 21%" },
      { value: "62", label: "индекс NPS", note: "лучший результат за 5 лет" },
    ],
  },
  comparison: {
    title: "Подписка: за и против",
    columns: [
      {
        heading: "Аргументы за",
        bullets: ["Предсказуемая выручка", "Частота покупок выше в 2,3 раза", "Данные о предпочтениях"],
      },
      {
        heading: "Риски",
        bullets: [
          "Затраты на доставку в первый год",
          "Каннибализация обычных продаж",
          "Сложность отмены для клиента",
        ],
      },
    ],
  },
  timeline: {
    title: "Дорожная карта",
    steps: [
      { date: "I кв.", title: "Пилот подписки", text: "Москва и Санкт-Петербург, 20 тыс. участников" },
      { date: "II кв.", title: "Рекомендации", text: "Новый движок в приложении и рассылках" },
      { date: "III кв.", title: "Точки выдачи", text: "Запуск партнёрской сети в 12 городах" },
      { date: "IV кв.", title: "Масштабирование", text: "Подписка во всех регионах присутствия" },
    ],
  },
  process: {
    title: "Как работает подписка",
    steps: [
      { title: "Оформление", text: "Клиент выбирает тариф в приложении за 30 секунд" },
      { title: "Заказ", text: "Бесплатная доставка любого заказа от 1 рубля" },
      { title: "Ранний доступ", text: "Новые коллекции на 48 часов раньше остальных" },
      { title: "Продление", text: "Автоматически, с напоминанием за 3 дня" },
    ],
  },
  "image-text": {
    eyebrow: "Клиентский опыт",
    title: "Магазин, который узнаёт вас",
    bullets: [
      "Подборки на главной меняются под историю покупок",
      "Размер и любимые бренды запоминаются автоматически",
      "Возврат оформляется в один шаг",
    ],
  },
  "image-full": {
    eyebrow: "Флагман",
    title: "Новый формат магазина на Тверской",
    subtitle: "Открытие в марте 2027: 600 м², примерочные с умными зеркалами и пункт выдачи онлайн-заказов.",
  },
  table: {
    title: "Сравнение тарифов подписки",
    table: {
      header: ["Тариф", "Цена в месяц", "Доставка", "Ранний доступ"],
      rows: [
        ["Базовый", "199 ₽", "Бесплатно от 1 500 ₽", "—"],
        ["Плюс", "349 ₽", "Всегда бесплатно", "24 часа"],
        ["Премиум", "599 ₽", "Экспресс бесплатно", "48 часов"],
      ],
    },
    takeaway: "Тариф «Плюс» закрывает 70% потребностей и станет основным в коммуникации.",
  },
  chart: {
    title: "Выручка онлайн-направления, млрд ₽",
    chart: {
      type: "column",
      categories: ["2022", "2023", "2024", "2025", "2026", "2027П"],
      series: [{ name: "Выручка", values: [4.1, 5.3, 6.8, 8.9, 12.3, 18.5] }],
    },
    takeaway: "Подписка и персонализация дают +6,2 млрд ₽ к базовому сценарию.",
  },
  diagram: {
    title: "Путь клиента в подписке",
    diagram: {
      variant: "flow",
      nodes: [
        { id: "a", label: "Первая покупка" },
        { id: "b", label: "Предложение подписки" },
        { id: "c", label: "Пробный месяц" },
        { id: "d", label: "Платная подписка" },
      ],
      edges: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "c", to: "d" },
      ],
    },
    takeaway: "Конверсия из пробного месяца в платную подписку в пилоте — 41%.",
  },
  closing: {
    title: "Спасибо",
    subtitle: "Готова ответить на вопросы и обсудить бюджет пилота",
    footer: "olga.smirnova@company.ru · +7 900 123-45-67",
  },
};

export const SAMPLE_EN: Record<L, SlideContent> = {
  title: {
    eyebrow: "Board meeting · December 2026",
    title: "Growing without losing quality",
    subtitle: "A plan to double online revenue in 2027",
    footer: "Olga Smirnova, Head of Growth",
  },
  section: { eyebrow: "02", title: "Market and competition" },
  "title-body": {
    title: "Why we are changing the strategy now",
    bullets: [
      "Online sales grew **38%**, margin fell to 14%",
      "Customer acquisition cost is up 1.6×",
      "Competitors launched subscriptions",
      "We own data on 2.4M customers",
    ],
  },
  "two-column": {
    title: "Two ways to grow",
    columns: [
      { heading: "Extensive", text: "More ads, more channels, more assortment. Quick wins, rising costs." },
      {
        heading: "Intensive",
        text: "Retention, repeat purchases and a larger basket through personalisation.",
      },
    ],
  },
  "three-column": {
    title: "Three priorities for 2027",
    columns: [
      { heading: "Subscription", text: "Free delivery and early access to collections." },
      { heading: "Personalisation", text: "Recommendations based on purchase history." },
      { heading: "Pick-up points", text: "200 new partner locations in large cities." },
    ],
  },
  quote: {
    quote: {
      text: "Customers don't leave because of price. They leave when they stop feeling remembered.",
      author: "Anna Kovaleva",
      role: "Head of Customer Care",
    },
  },
  "big-number": {
    title: "2026 in numbers",
    metrics: [
      { value: "2.4M", label: "active customers" },
      { value: "38%", label: "online growth" },
      { value: "62", label: "NPS" },
      { value: "14%", label: "online margin" },
    ],
  },
  comparison: {
    title: "Subscription: pros and cons",
    columns: [
      { heading: "Pros", bullets: ["Predictable revenue", "2.3× purchase frequency"] },
      { heading: "Risks", bullets: ["Delivery costs", "Cannibalisation"] },
    ],
  },
  timeline: {
    title: "Roadmap",
    steps: [
      { date: "Q1", title: "Pilot" },
      { date: "Q2", title: "Recommendations" },
      { date: "Q3", title: "Pick-up network" },
      { date: "Q4", title: "Scale" },
    ],
  },
  process: {
    title: "How it works",
    steps: [
      { title: "Sign up", text: "30 seconds in the app" },
      { title: "Order", text: "Free delivery" },
      { title: "Renew", text: "Automatic, with a reminder" },
    ],
  },
  "image-text": {
    title: "A store that knows you",
    bullets: ["Personal picks on the home screen", "Sizes remembered automatically", "One-step returns"],
  },
  "image-full": { title: "New flagship on Tverskaya", subtitle: "Opening March 2027." },
  table: {
    title: "Plans",
    table: {
      header: ["Plan", "Price", "Delivery"],
      rows: [
        ["Basic", "$2.99", "Free over $20"],
        ["Plus", "$4.99", "Always free"],
        ["Premium", "$7.99", "Free express"],
      ],
    },
  },
  chart: {
    title: "Revenue mix, %",
    chart: {
      type: "donut",
      categories: ["Online", "Stores", "Partners"],
      series: [{ name: "Share", values: [46, 41, 13] }],
    },
  },
  diagram: {
    title: "Decision tree",
    diagram: {
      variant: "tree",
      nodes: [
        { id: "r", label: "Customer" },
        { id: "a", label: "Subscriber" },
        { id: "b", label: "Regular" },
        { id: "c", label: "Plus" },
        { id: "d", label: "Premium" },
      ],
      edges: [
        { from: "r", to: "a" },
        { from: "r", to: "b" },
        { from: "a", to: "c" },
        { from: "a", to: "d" },
      ],
    },
  },
  closing: { title: "Thank you", subtitle: "Questions and discussion", footer: "olga@company.com" },
};

/** Deliberately long content: exercises auto-fit, compact density, layout change and splitting. */
export const STRESS_RU: Partial<Record<L, SlideContent>> = {
  "title-body": {
    eyebrow: "Подробности",
    title: "Подробный разбор причин снижения маржинальности онлайн-направления за последние два года",
    bullets: [
      "Стоимость доставки выросла на 27% из-за подорожания топлива и дефицита курьеров в крупных городах, особенно в часы пик и в выходные дни",
      "Доля заказов с бесплатной доставкой увеличилась с 31% до 58% после запуска промоакций, которые не были ограничены минимальной суммой",
      "Средний чек снизился на 9%: клиенты стали чаще заказывать по одной позиции, пользуясь бесплатной доставкой",
      "Возвраты выросли до 24% заказов в категории одежды и обуви, а обработка каждого возврата обходится в 340 рублей",
      "Расходы на performance-маркетинг выросли в 1,6 раза, при этом конверсия из клика в заказ упала с 2,8% до 2,1%",
      "Складская логистика не успевает за ростом: 14% заказов собираются с задержкой более суток",
      "Скидки по программе лояльности суммируются с сезонными акциями и в пиковые недели съедают до 6 п.п. маржи",
      "Ассортимент разросся до 48 тысяч позиций, из которых 30% продаются реже одного раза в месяц",
      "Стоимость поддержки клиентов выросла на 35% из-за увеличения числа обращений по статусу доставки",
      "Интеграции с маркетплейсами требуют отдельной команды и дублируют процессы",
    ],
  },
  "three-column": {
    title: "Ключевые инициативы и их ожидаемый эффект на выручку и маржу в 2027 году",
    columns: [
      {
        heading: "Подписка «Плюс» с бесплатной доставкой",
        text: "Запуск в двух городах в первом квартале, масштабирование на все регионы к концу года. Ожидаем рост частоты покупок в 2,3 раза и снижение оттока на 18%, что компенсирует затраты на доставку уже на шестой месяц.",
      },
      {
        heading: "Персональные рекомендации в приложении",
        text: "Новый движок рекомендаций на основе истории покупок, просмотров и сезонности. Цель — увеличить долю покупок из рекомендаций с 7% до 15% и средний чек на 11%.",
      },
      {
        heading: "Партнёрские пункты выдачи заказов",
        text: "Двести новых точек в городах-миллионниках за счёт партнёров. Снижение стоимости последней мили на 22% и рост доли самовывоза до 35% заказов.",
      },
    ],
  },
  timeline: {
    title: "Подробный план внедрения на 2027–2028 годы",
    steps: [
      {
        date: "Январь",
        title: "Исследование клиентов",
        text: "Глубинные интервью и анализ данных о покупках",
      },
      { date: "Март", title: "Пилот подписки", text: "20 тысяч участников в двух городах" },
      { date: "Май", title: "Движок рекомендаций", text: "Запуск в приложении и рассылках" },
      { date: "Июль", title: "Пункты выдачи", text: "Первые 50 партнёрских точек" },
      { date: "Сентябрь", title: "Регионы", text: "Расширение подписки на 12 городов" },
      { date: "Ноябрь", title: "Пиковый сезон", text: "Нагрузочные тесты и усиление логистики" },
      { date: "2028", title: "Масштаб", text: "Все регионы присутствия и новые категории" },
      { date: "2028", title: "Международный запуск", text: "Казахстан и Беларусь" },
    ],
  },
  table: {
    title: "Показатели по регионам",
    table: {
      header: ["Регион", "Выручка, млн ₽", "Рост", "Доля онлайн", "NPS"],
      rows: [
        ["Москва", "4 820", "+34%", "52%", "64"],
        ["Санкт-Петербург", "2 140", "+29%", "47%", "61"],
        ["Екатеринбург", "780", "+41%", "38%", "66"],
        ["Новосибирск", "640", "+37%", "35%", "59"],
        ["Казань", "590", "+45%", "33%", "67"],
        ["Нижний Новгород", "510", "+31%", "31%", "58"],
        ["Краснодар", "480", "+52%", "36%", "63"],
        ["Самара", "420", "+27%", "29%", "57"],
        ["Ростов-на-Дону", "410", "+33%", "30%", "60"],
        ["Уфа", "350", "+39%", "28%", "62"],
        ["Пермь", "310", "+24%", "27%", "56"],
        ["Воронеж", "290", "+36%", "29%", "61"],
        ["Красноярск", "280", "+30%", "26%", "58"],
        ["Владивосток", "190", "+21%", "24%", "55"],
      ],
    },
    takeaway: "Регионы растут быстрее Москвы — основной резерв роста за пределами столицы.",
  },
  quote: {
    quote: {
      text: "Мы долго думали, что главное — это скорость доставки и цена. Но когда мы поговорили с сотней постоянных клиентов, выяснилось, что для них важнее другое: чтобы магазин помнил их размер, любимые бренды и не присылал одинаковые рассылки всем подряд. Персонализация оказалась не модным словом, а базовым ожиданием.",
      author: "Анна Ковалёва",
      role: "руководитель клиентского сервиса",
    },
  },
};

const ORDER: L[] = [
  "title",
  "section",
  "title-body",
  "big-number",
  "two-column",
  "three-column",
  "comparison",
  "chart",
  "table",
  "timeline",
  "process",
  "diagram",
  "image-text",
  "image-full",
  "quote",
  "closing",
];

export function demoDeck(lang: "ru" | "en" = "ru"): { title: string; slides: DeckInput[] } {
  const sample = lang === "ru" ? SAMPLE_RU : SAMPLE_EN;
  return {
    title: lang === "ru" ? "Стратегия роста 2027" : "Growth strategy 2027",
    slides: ORDER.map((layoutId) => ({ layoutId, content: sample[layoutId] })),
  };
}

export const LAYOUT_ORDER = ORDER;
