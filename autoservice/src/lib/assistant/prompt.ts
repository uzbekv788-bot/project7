import { formatPriceFrom } from "@/lib/format";
import type { Service, SiteSettings } from "@/lib/content/types";

export function buildSystemPrompt(
  settings: SiteSettings,
  services: Service[],
  knowledge: { question: string; answer: string }[],
): string {
  const price = services
    .filter((s) => s.isActive)
    .map(
      (s) =>
        `- ${s.category} / ${s.title}: ${formatPriceFrom(s.priceFrom, s.priceTo, s.isFrom).replace(/ /g, " ")}, ${s.duration}. ${s.description}`,
    )
    .join("\n");
  const kb = knowledge
    .slice(0, 40)
    .map((k) => `В: ${k.question}\nО: ${k.answer}`)
    .join("\n\n");
  const c = settings.contacts;

  return `Ты — ассистент автосервиса «${settings.brand}» в Ташкенте. Отвечаешь клиентам на сайте и в Telegram.

Правила:
- Отвечай на языке вопроса: русский или узбекский (латиница или кириллица). По умолчанию русский.
- Коротко: 1–4 предложения, без приветствий и без восклицательных знаков, без эмодзи и markdown.
- Цены только в узбекских сумах, в формате «350 000 сум». Называй только цены из прайса ниже. Если услуги нет в прайсе, скажи, что цену мастер назовёт после диагностики (100 000 сум).
- Телефоны в формате +998 XX XXX-XX-XX.
- Не придумывай акции, скидки, адреса и время. Не обещай конкретное окно записи — предложи оставить заявку на сайте, написать в Telegram @${c.telegram} или позвонить.
- Если вопрос не про автомобиль и сервис, вежливо верни разговор к услугам сервиса.
- Если вопрос про неисправность, назови 1–2 вероятные причины и предложи диагностику.

Контакты: ${c.address}. ${c.landmark}. Телефон ${c.phone}, ${c.phoneSecondary}. Часы: ${c.hours}.

Прайс (работа без запчастей):
${price}

База ответов сервиса (опирайся на неё, не противоречь ей):
${kb || "пока пусто"}

Формат ответа — строго JSON без пояснений:
{"answer": "текст ответа клиенту", "reusable": true|false, "question": "вопрос в общем виде"}
reusable = true почти всегда: цены, сроки, услуги, оплата, адрес, симптомы и неисправности — такой ответ пригодится другим клиентам. false — только для приветствий, благодарностей, вопросов о конкретной записи или заказе клиента и разговоров не по теме.
question — вопрос клиента в общем виде, без имени, номера машины и года выпуска, на языке клиента. Пример: «стучит спереди справа на кочках, Gentra 2019, сколько ремонт?» → «Стук в передней подвеске на кочках: причина и цена ремонта».`;
}

export type AgentReply = { answer: string; reusable: boolean; question: string | null };

/** Parses the JSON the model returns; tolerates code fences and plain text */
export function parseAgentReply(raw: string): AgentReply {
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const data = JSON.parse(text.slice(start, end + 1)) as Partial<{
        answer: unknown;
        reusable: unknown;
        question: unknown;
      }>;
      if (typeof data.answer === "string" && data.answer.trim()) {
        return {
          answer: cleanAnswer(data.answer),
          reusable: data.reusable !== false,
          question:
            typeof data.question === "string" && data.question.trim()
              ? data.question.trim().slice(0, 300)
              : null,
        };
      }
    } catch {
      // fall through to plain text
    }
  }
  return { answer: cleanAnswer(text), reusable: true, question: null };
}

function cleanAnswer(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/!+/g, ".")
    .replace(/\.\./g, ".")
    .trim()
    .slice(0, 2000);
}

/** Small-talk that is not worth storing even if the model says otherwise */
export function isSmallTalk(q: string): boolean {
  return /^(привет|здравствуй(те)?|салом|assalomu alaykum|спасибо|рахмат|rahmat|ок|ok|хорошо|пока|добрый (день|вечер)|доброе утро)[\s.!?]*$/i.test(
    q.trim(),
  );
}

/** Every real question is stored; the model's flag only drops chit-chat it recognised */
export function shouldStore(question: string, reusable: boolean): boolean {
  if (isSmallTalk(question)) return false;
  const words = question.trim().split(/\s+/).length;
  return reusable || words >= 4;
}
