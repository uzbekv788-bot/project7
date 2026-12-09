import type { LayoutId, SlideContent } from "../model/types";

type L = Exclude<LayoutId, "freeform">;

/** Neutral starter content for a slide added by hand. */
export function templateContent(layout: L, lang: string): SlideContent {
  const ru = lang !== "en";
  const t = (r: string, e: string) => (ru ? r : e);
  const item = (n: number) => t(`Пункт ${n}`, `Point ${n}`);
  switch (layout) {
    case "title":
      return {
        title: t("Название презентации", "Presentation title"),
        subtitle: t("Подзаголовок", "Subtitle"),
      };
    case "section":
      return { title: t("Название раздела", "Section title") };
    case "title-body":
      return { title: t("Заголовок слайда", "Slide title"), bullets: [1, 2, 3].map(item) };
    case "two-column":
    case "comparison":
      return {
        title: t("Заголовок слайда", "Slide title"),
        columns: [
          { heading: t("Вариант А", "Option A"), bullets: [item(1), item(2)] },
          { heading: t("Вариант Б", "Option B"), bullets: [item(1), item(2)] },
        ],
      };
    case "three-column":
      return {
        title: t("Заголовок слайда", "Slide title"),
        columns: [1, 2, 3].map((n) => ({
          heading: t(`Блок ${n}`, `Block ${n}`),
          text: t("Короткое описание", "Short description"),
        })),
      };
    case "quote":
      return { quote: { text: t("Текст цитаты", "Quote text"), author: t("Автор", "Author") } };
    case "big-number":
      return {
        title: t("Ключевые показатели", "Key figures"),
        metrics: [
          { value: "42%", label: t("Показатель", "Metric") },
          { value: t("1,2 млн", "1.2M"), label: t("Показатель", "Metric") },
        ],
      };
    case "timeline":
    case "process":
      return {
        title: t("Этапы", "Stages"),
        steps: [1, 2, 3, 4].map((n) => ({
          title: t(`Этап ${n}`, `Stage ${n}`),
          text: t("Описание", "Description"),
        })),
      };
    case "image-text":
      return {
        title: t("Заголовок слайда", "Slide title"),
        text: t("Пояснение к изображению", "Image description"),
      };
    case "image-full":
      return { title: t("Заголовок слайда", "Slide title"), subtitle: t("Подпись", "Caption") };
    case "table":
      return {
        title: t("Таблица", "Table"),
        table: {
          header: [t("Показатель", "Metric"), "2025", "2026"],
          rows: [
            [t("Строка 1", "Row 1"), "10", "12"],
            [t("Строка 2", "Row 2"), "20", "24"],
            [t("Строка 3", "Row 3"), "30", "36"],
          ],
        },
      };
    case "chart":
      return {
        title: t("Диаграмма", "Chart"),
        chart: {
          type: "column",
          categories: ["Q1", "Q2", "Q3", "Q4"],
          series: [{ name: "2026", values: [12, 18, 15, 24] }],
        },
      };
    case "diagram":
      return {
        title: t("Схема", "Diagram"),
        diagram: {
          variant: "flow",
          nodes: [1, 2, 3].map((n) => ({ id: `n${n}`, label: t(`Шаг ${n}`, `Step ${n}`) })),
          edges: [
            { from: "n1", to: "n2" },
            { from: "n2", to: "n3" },
          ],
        },
      };
    case "closing":
      return {
        title: t("Спасибо!", "Thank you!"),
        subtitle: t("Вопросы и контакты", "Questions and contacts"),
      };
  }
}
