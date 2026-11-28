# SPEC — SMM Spark

## 1. Стек

| Слой        | Технология                                                                              |
| ----------- | --------------------------------------------------------------------------------------- |
| Фреймворк   | Next.js 15 (App Router), React 19, TypeScript (strict)                                  |
| Стили       | Tailwind CSS v4, CSS-переменные (дизайн-токены)                                         |
| AI          | `@google/genai`, модель `gemini-3.1-flash-lite` (переопределяется через `GEMINI_MODEL`) |
| Валидация   | zod                                                                                     |
| Тесты       | Vitest (unit), Playwright (e2e)                                                         |
| Качество    | ESLint (next/core-web-vitals + TS), Prettier, `tsc --noEmit`                            |
| Хостинг     | Netlify (`@netlify/plugin-nextjs`)                                                      |
| Репозиторий | GitHub `uzbekv788-bot/project7`                                                         |

## 2. Архитектура

```
Browser (React client)
  ├─ Wizard (Platform → Topic → Tone → Result)
  ├─ History (localStorage: smm-spark:history)
  ├─ Theme (localStorage: smm-spark:theme, data-theme на <html>)
  └─ i18n (localStorage: smm-spark:lang, словари ru/en)
        │ POST /api/generate (JSON)
        ▼
Next.js Route Handler (Node runtime)
  ├─ zod-валидация + rate-limit (in-memory, 10 req/min/IP)
  ├─ buildPrompt(input)  → system instruction + user prompt
  └─ GoogleGenAI.models.generateContent({ model, contents, config: { responseMimeType: "application/json", responseSchema } })
        ▼
Gemini API (generativelanguage.googleapis.com)
```

## 3. Структура каталогов

```
src/
  app/
    layout.tsx          – шрифт Manrope, провайдеры, анти-FOUC скрипт темы
    page.tsx            – Hero + Wizard + History
    globals.css         – токены, glass-утилиты, анимации
    api/generate/route.ts
  components/
    Header.tsx  ThemeToggle.tsx  LangToggle.tsx  Hero.tsx
    wizard/Wizard.tsx  StepPlatform.tsx  StepTopic.tsx  StepTone.tsx  StepResult.tsx  Stepper.tsx
    preview/PostPreview.tsx
    history/HistoryPanel.tsx
  lib/
    types.ts  schema.ts  prompt.ts  gemini.ts  rateLimit.ts  history.ts  i18n.ts  platforms.ts
  providers/AppProvider.tsx   – контекст lang/theme/history
tests/unit/*.test.ts
e2e/*.spec.ts
```

## 4. API

### POST `/api/generate`

Request:

```json
{
  "platform": "instagram|telegram|vk|tiktok|x",
  "topic": "string 3..500",
  "audience": "string 0..200",
  "keywords": "string 0..200",
  "tone": "friendly|expert|humor|inspiring|selling",
  "length": "short|medium|long",
  "emoji": true,
  "hashtags": true,
  "cta": true,
  "lang": "ru|en"
}
```

Response 200:

```json
{ "text": "string", "hashtags": ["#tag"], "title": "string" }
```

Поля `mode` (`topic|text`), `sourceText` (до 3000 символов, обязателен в режиме `text`) и `image` (bool) добавлены для режима «Из моего текста» и фото.

Ошибки: `400 { error: "validation", details }`, `429 { error: "rate_limited" }`, `500 { error: "missing_key" | "generation_failed" }`.

Режим mock: при `GEMINI_MOCK=1` возвращается детерминированный ответ (для e2e без ключа).

### POST `/api/image`

Request: `{ "platform": "...", "title": "string", "text": "string 3..4000" }`
Response 200: `{ "image": "data:image/png;base64,..." }`
Ошибки: `429 { error: "image_quota" }` (нет квоты, на бесплатном тарифе Gemini API изображения недоступны), `429 { error: "rate_limited" }`, `502 { error: "image_failed" }`.
Модель: `gemini-3.1-flash-lite-image` (переопределяется `GEMINI_IMAGE_MODEL`), `responseModalities: ["IMAGE"]`, `imageConfig.aspectRatio`: Instagram 4:5, TikTok 9:16, VK 1:1, Telegram и X 16:9.

### Голосовой ввод

Хук `useSpeechInput`: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), `lang = "ru-RU"`, `continuous`, `interimResults`. Финальные фразы дописываются в активное поле, промежуточные показываются под ним. Если API нет, кнопка скрыта. В чат‑артефакте Claude браузерный микрофон заблокирован, поэтому используется возможность `dictation`.

### История и фото

Фото сжимается на клиенте до JPEG ≤ 640px и хранится в localStorage вместе с записью. Если хранилище переполнено, фото удаляются сначала из старых записей.

## 5. Промпт

- System instruction: роль SMM-копирайтера, правила платформы (лимиты: X ≤ 280 символов, Instagram ≤ 2200, Telegram ≤ 4096, VK ≤ 3000, TikTok ≤ 2200), язык ответа, запрет на выдуманные факты.
- Длина: short ≈ 40–80 слов, medium ≈ 100–180, long ≈ 220–350 (для X всегда short).
- Структурированный JSON-вывод через `responseSchema`.

## 6. Модели данных

```ts
type HistoryItem = { id: string; createdAt: number; input: GenerateInput; output: GenerateOutput };
```

Хранится максимум 20 записей, новые добавляются в начало.

## 7. Дизайн-система

- Шрифт: Manrope 400/500/600/700/800 (next/font, кириллица + латиница).
- Акцент: градиент `#8B5CF6 → #EC4899`; `--accent: #8B5CF6`, `--accent-2: #EC4899`.
- Glass: `background: var(--glass-bg)`, `backdrop-filter: blur(16px) saturate(160%)`, граница 1px `var(--glass-border)`.
- Радиусы: `--radius: 12px`, `--radius-sm: 10px`.
- Темы: `[data-theme=light|dark]`, по умолчанию `prefers-color-scheme`.
- Анимации: fade/slide между шагами (200–300 мс), hover-подъём карточек, эффект «печати» результата; учитывается `prefers-reduced-motion`.

## 8. Тестирование

- Unit: schema, prompt, history, rateLimit.
- E2E (Playwright, mock-режим): полный проход мастера, валидация, копирование, история, переключение темы и языка, мобильный вьюпорт.
- Smoke против live Gemini при наличии ключа.

## 9. Деплой

- `netlify.toml`: build `npm run build`, плагин `@netlify/plugin-nextjs`.
- Переменные окружения Netlify: `GEMINI_API_KEY` (секрет, задаёт владелец), `GEMINI_MODEL` (опционально).
